import { useState, useEffect, useCallback, useRef, useMemo } from 'react';
import PropTypes from 'prop-types';
import { FloppyDisk, Table, Warning, ListChecks, X } from '@phosphor-icons/react';
import { getGradesSpreadsheet, saveBatchGrades } from '../../services/gradeService.js';
import { getColorForValue, getUmbralesColor, getAccessibilityIndicator } from '../../services/calificacionesSpreadsheetService.js';
import { LIMITS } from '../../data/constants.js';
import { PERIODOS_LIST } from '../../data/constants.js';
import { useAppContext } from '../../context/AppContext.jsx';
import { useGroupContext } from '../../context/GroupContext.jsx';
import { obtenerRubricaPorId, obtenerRubricasCatalogo, aplicarRubrica, calcularCalificacionRubrica } from '../../services/rubricaService.js';
import { calcularPromediosFila, calcularPromediosColumna } from '../../services/promedioService.js';
import RubricaApplicator from '../rubricas/RubricaApplicator.jsx';
import { LoadingSpinner, Toast } from '../common';
import styles from './GradeSpreadsheet.module.css';

/**
 * Vista tipo hoja de cálculo para calificaciones.
 * Muestra todos los estudiantes (filas) × todas las evaluaciones (columnas).
 * Permite editar inline y guardar en lote.
 */
export default function GradeSpreadsheet({ groupId, topics = [] }) {
  const { activePeriodoId, setActivePeriodoId } = useAppContext();
  const { group } = useGroupContext();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [selectedTopicId, setSelectedTopicId] = useState('');
  const [umbrales, setUmbrales] = useState({ verde: 8, amarillo: 6 });
  const [students, setStudents] = useState([]);
  const [evaluations, setEvaluations] = useState([]);
  const [grades, setGrades] = useState({});
  const [editedCells, setEditedCells] = useState({});
  const [toast, setToast] = useState(null);
  const [contextMenu, setContextMenu] = useState(null);
  const [selectedEvalForRubrica, setSelectedEvalForRubrica] = useState(null);
  const [rubricaData, setRubricaData] = useState(null);
  const [rubricasCatalogo, setRubricasCatalogo] = useState([]);
  const [loadingRubrica, setLoadingRubrica] = useState(false);
  const [selectedCatalogoRubricaId, setSelectedCatalogoRubricaId] = useState('');
  const tableRef = useRef(null);
  const rubricaPanelRef = useRef(null);

  const loadData = useCallback(async () => {
    if (!groupId) return;
    setLoading(true);
    try {
      const data = await getGradesSpreadsheet(
        groupId,
        selectedTopicId || null,
        activePeriodoId || null
      );
      setStudents(data.students);
      setEvaluations(data.evaluations);
      setGrades(data.grades);
      setEditedCells({});
    } catch {
      setToast({ message: 'Error al cargar calificaciones', variant: 'error' });
    } finally {
      setLoading(false);
    }
  }, [groupId, selectedTopicId, activePeriodoId]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // Cargar umbrales de color al montar
  useEffect(() => {
    async function loadUmbrales() {
      const u = await getUmbralesColor();
      setUmbrales(u);
    }
    loadUmbrales();
  }, []);

  // Load rubrica when evaluation is selected for rubrica application
  useEffect(() => {
    if (!selectedEvalForRubrica) {
      // Use a microtask to avoid synchronous setState in effect body
      const cleanup = () => {
        setRubricaData(null);
        setRubricasCatalogo([]);
        setSelectedCatalogoRubricaId('');
      };
      cleanup();
      return;
    }

    const evaluation = evaluations.find(e => e.id === selectedEvalForRubrica);
    if (!evaluation) return;

    let cancelled = false;

    async function loadRubrica() {
      setLoadingRubrica(true);
      try {
        if (evaluation.tipoEvaluacion === 'rubrica' && evaluation.rubricaId) {
          const rubrica = await obtenerRubricaPorId(evaluation.rubricaId);
          if (!cancelled) {
            setRubricaData(rubrica);
            setRubricasCatalogo([]);
          }
        } else {
          const grado = group?.grado || '';
          const asignatura = evaluation.topicNombre || '';
          if (grado && asignatura) {
            const catalogo = await obtenerRubricasCatalogo(grado, asignatura);
            if (!cancelled) {
              setRubricaData(null);
              setRubricasCatalogo(catalogo);
            }
          } else {
            if (!cancelled) {
              setRubricaData(null);
              setRubricasCatalogo([]);
            }
          }
        }
      } catch {
        if (!cancelled) {
          setToast({ message: 'Error al cargar rúbrica', variant: 'error' });
        }
      } finally {
        if (!cancelled) {
          setLoadingRubrica(false);
        }
      }
    }

    loadRubrica();

    return () => { cancelled = true; };
  }, [selectedEvalForRubrica, evaluations, group]);

  // Scroll to rubrica panel when it opens
  useEffect(() => {
    if (selectedEvalForRubrica && rubricaPanelRef.current) {
      rubricaPanelRef.current.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }, [selectedEvalForRubrica, rubricaData]);

  // Handle selecting a rubrica from catalog
  const handleCatalogoSelect = useCallback(async (rubricaId) => {
    setSelectedCatalogoRubricaId(rubricaId);
    if (!rubricaId) {
      setRubricaData(null);
      return;
    }
    setLoadingRubrica(true);
    try {
      const rubrica = await obtenerRubricaPorId(rubricaId);
      setRubricaData(rubrica);
    } catch {
      setToast({ message: 'Error al cargar rúbrica seleccionada', variant: 'error' });
    } finally {
      setLoadingRubrica(false);
    }
  }, []);

  // Handle applying the rubrica to a student
  const handleAplicarRubrica = useCallback(async (estudianteId, selecciones) => {
    if (!rubricaData || !selectedEvalForRubrica) return;

    try {
      await aplicarRubrica(rubricaData.id, selectedEvalForRubrica, estudianteId, selecciones);
      const calificacion = calcularCalificacionRubrica(selecciones);
      setToast({
        message: `Calificación guardada: ${calificacion}`,
        variant: 'success',
      });
      // Reload data to reflect saved grades
      await loadData();
    } catch (error) {
      setToast({
        message: error.message || 'Error al guardar la calificación. Intenta de nuevo.',
        variant: 'error',
      });
    }
  }, [rubricaData, selectedEvalForRubrica, loadData]);

  const handleCloseRubricaPanel = useCallback(() => {
    setSelectedEvalForRubrica(null);
    setRubricaData(null);
    setRubricasCatalogo([]);
    setSelectedCatalogoRubricaId('');
  }, []);

  // Close context menu when clicking outside
  useEffect(() => {
    if (!contextMenu) return;
    function handleClickOutside() {
      setContextMenu(null);
    }
    document.addEventListener('click', handleClickOutside);
    return () => document.removeEventListener('click', handleClickOutside);
  }, [contextMenu]);

  const handleCellChange = useCallback((studentId, evaluationId, value) => {
    const key = `${studentId}_${evaluationId}`;
    setEditedCells(prev => ({ ...prev, [key]: value }));
  }, []);

  const getCellValue = useCallback((studentId, evaluationId) => {
    const key = `${studentId}_${evaluationId}`;
    if (key in editedCells) return editedCells[key];
    const grade = grades[key];
    return grade ? String(grade.valor) : '';
  }, [editedCells, grades]);

  const hasChanges = Object.keys(editedCells).length > 0;

  /**
   * Obtiene las props de semáforo para una celda dada su valor numérico.
   * @param {string} rawValue - Valor crudo de la celda (string del input)
   * @param {{ verde: number, amarillo: number }} umbralValues
   * @returns {{ color: string, colorClass: string, indicator: { icon: string|null, label: string } }}
   */
  function getSemaforoProps(rawValue, umbralValues) {
    const numVal = rawValue !== '' ? Number(rawValue) : null;
    const value = (numVal !== null && !isNaN(numVal)) ? numVal : null;
    const color = getColorForValue(value, umbralValues);
    const indicator = getAccessibilityIndicator(color);
    return { color, colorClass: styles[`semaforo_${color}`] || '', indicator };
  }

  // Build gradesMap for promedioService (incorporates edited cells)
  const gradesMap = useMemo(() => {
    const map = {};
    for (const student of students) {
      map[student.id] = {};
      for (const ev of evaluations) {
        const key = `${student.id}_${ev.id}`;
        let val;
        if (key in editedCells) {
          val = editedCells[key];
        } else {
          const grade = grades[key];
          val = grade ? String(grade.valor) : '';
        }
        const num = Number(val);
        map[student.id][ev.id] = val !== '' && !isNaN(num) ? num : null;
      }
    }
    return map;
  }, [students, evaluations, grades, editedCells]);

  // Promedios por fila (por estudiante) — reactivo
  const promediosFila = useMemo(() => {
    const evaluacionIds = evaluations.map(ev => ev.id);
    return calcularPromediosFila(gradesMap, evaluacionIds);
  }, [gradesMap, evaluations]);

  // Promedios por columna (promedio del grupo por evaluación) — reactivo
  const promediosColumna = useMemo(() => {
    const estudianteIds = students.map(s => s.id);
    return calcularPromediosColumna(gradesMap, estudianteIds);
  }, [gradesMap, students]);

  // Promedio general del grupo (promedio de los promedios por fila)
  const promedioGeneralGrupo = useMemo(() => {
    const valores = Object.values(promediosFila).filter(v => v !== null);
    if (valores.length === 0) return null;
    const suma = valores.reduce((acc, v) => acc + v, 0);
    return Math.round((suma / valores.length) * 10) / 10;
  }, [promediosFila]);

  const handleSaveAll = useCallback(async () => {
    if (!hasChanges) return;
    setSaving(true);

    const gradesToSave = Object.entries(editedCells)
      .filter(([, value]) => value !== '')
      .map(([key, value]) => {
        const [estudianteId, evaluacionId] = key.split('_');
        const evaluation = evaluations.find(e => e.id === evaluacionId);
        return {
          estudianteId,
          evaluacionId,
          temaId: evaluation?.temaId || '',
          valor: Number(value),
        };
      });

    try {
      const result = await saveBatchGrades(gradesToSave);
      const total = result.saved + result.updated;
      setToast({
        message: `${total} calificación${total !== 1 ? 'es' : ''} guardada${total !== 1 ? 's' : ''} correctamente`,
        variant: 'success',
      });
      await loadData();
    } catch (error) {
      setToast({ message: error.message || 'Error al guardar', variant: 'error' });
    } finally {
      setSaving(false);
    }
  }, [editedCells, evaluations, hasChanges, loadData]);

  if (!groupId) {
    return (
      <div className={styles.empty}>
        <Table size={48} weight="regular" />
        <p>Selecciona un grupo para ver la tabla de calificaciones.</p>
      </div>
    );
  }

  return (
    <div className={styles.container}>
      {/* Filtros */}
      <div className={styles.filters}>
        <div className={styles.filterItem}>
          <label htmlFor="spreadsheet-topic" className={styles.filterLabel}>Tema:</label>
          <select
            id="spreadsheet-topic"
            className={styles.select}
            value={selectedTopicId}
            onChange={(e) => setSelectedTopicId(e.target.value)}
          >
            <option value="">Todos los temas</option>
            {topics.map(t => (
              <option key={t.id} value={t.id}>{t.nombre}</option>
            ))}
          </select>
        </div>
        <div className={styles.filterItem}>
          <label htmlFor="spreadsheet-periodo" className={styles.filterLabel}>Periodo:</label>
          <select
            id="spreadsheet-periodo"
            className={styles.select}
            value={activePeriodoId}
            onChange={(e) => setActivePeriodoId(e.target.value)}
          >
            <option value="">Todos los periodos</option>
            {PERIODOS_LIST.map(p => (
              <option key={p.id} value={p.id}>{p.nombre}</option>
            ))}
          </select>
        </div>

        {hasChanges && (
          <button
            className={styles.saveButton}
            onClick={handleSaveAll}
            disabled={saving}
            aria-label="Guardar todas las calificaciones"
          >
            <FloppyDisk size={20} weight="bold" />
            {saving ? 'Guardando...' : `Guardar todo (${Object.keys(editedCells).length})`}
          </button>
        )}
      </div>

      {/* Tabla */}
      {loading ? (
        <LoadingSpinner label="Cargando tabla..." />
      ) : evaluations.length === 0 ? (
        <div className={styles.empty}>
          <Warning size={48} weight="regular" />
          <p>No hay evaluaciones para los filtros seleccionados.</p>
        </div>
      ) : (
        <div className={styles.tableWrapper} ref={tableRef}>
          <table className={styles.table} aria-label="Tabla de calificaciones">
            <thead>
              <tr>
                <th className={styles.stickyCol}>#</th>
                <th className={styles.stickyColName}>Estudiante</th>
                {evaluations.map(ev => (
                  <th
                    key={ev.id}
                    className={styles.evalHeader}
                    title={`${ev.topicNombre} — ${ev.nombre}`}
                    onClick={(e) => {
                      e.stopPropagation();
                      setContextMenu({
                        evaluationId: ev.id,
                        position: { x: e.clientX, y: e.clientY }
                      });
                    }}
                    style={{ cursor: 'pointer' }}
                  >
                    <span className={styles.evalTopic}>{ev.topicNombre}</span>
                    <span className={styles.evalName}>{ev.nombre}</span>
                  </th>
                ))}
                <th className={styles.avgHeader}>Promedio</th>
              </tr>
            </thead>
            <tbody>
              {students.map(student => {
                const avg = promediosFila[student.id];

                return (
                  <tr key={student.id}>
                    <td className={styles.stickyCol}>{student.numeroDeLista}</td>
                    <td className={styles.stickyColName}>{student.nombreCompleto}</td>
                    {evaluations.map(ev => {
                      const value = getCellValue(student.id, ev.id);
                      const key = `${student.id}_${ev.id}`;
                      const isEdited = key in editedCells;
                      const numVal = Number(value);
                      const isInvalid = value !== '' && (isNaN(numVal) || numVal < LIMITS.MIN_GRADE || numVal > LIMITS.MAX_GRADE);
                      const semaforoProps = getSemaforoProps(value, umbrales);

                      return (
                        <td key={ev.id} className={`${styles.gradeCell} ${isEdited ? styles.editedCell : ''} ${isInvalid ? styles.invalidCell : ''} ${semaforoProps.colorClass}`}>
                          <input
                            type="number"
                            min={LIMITS.MIN_GRADE}
                            max={LIMITS.MAX_GRADE}
                            step="0.1"
                            value={value}
                            onChange={(e) => handleCellChange(student.id, ev.id, e.target.value)}
                            className={styles.cellInput}
                            aria-label={`Calificación de ${student.nombreCompleto} en ${ev.nombre}: ${value || 'sin valor'}${semaforoProps.indicator.label ? `, ${semaforoProps.indicator.label}` : ''}`}
                          />
                          {semaforoProps.indicator.icon && (
                            <span className={styles.semaforoIndicator} aria-hidden="true">
                              {semaforoProps.indicator.icon}
                            </span>
                          )}
                        </td>
                      );
                    })}
                    <td className={`${styles.promedioCell} ${styles[`semaforo_${getColorForValue(avg, umbrales)}`] || ''}`}>
                      {avg !== null ? avg : '—'}
                      {avg !== null && getAccessibilityIndicator(getColorForValue(avg, umbrales)).icon && (
                        <span className={styles.semaforoIndicator} aria-hidden="true">
                          {getAccessibilityIndicator(getColorForValue(avg, umbrales)).icon}
                        </span>
                      )}
                    </td>
                  </tr>
                );
              })}
              {/* Fila de Promedio del grupo */}
              <tr className={styles.promedioRow}>
                <td className={styles.stickyCol}></td>
                <td className={`${styles.stickyColName} ${styles.promedioCell}`}>Promedio del grupo</td>
                {evaluations.map(ev => {
                  const colAvg = promediosColumna[ev.id] !== null && promediosColumna[ev.id] !== undefined ? promediosColumna[ev.id] : null;
                  return (
                    <td key={ev.id} className={`${styles.promedioCell} ${styles[`semaforo_${getColorForValue(colAvg, umbrales)}`] || ''}`}>
                      {colAvg !== null ? colAvg : '—'}
                      {colAvg !== null && getAccessibilityIndicator(getColorForValue(colAvg, umbrales)).icon && (
                        <span className={styles.semaforoIndicator} aria-hidden="true">
                          {getAccessibilityIndicator(getColorForValue(colAvg, umbrales)).icon}
                        </span>
                      )}
                    </td>
                  );
                })}
                <td className={`${styles.promedioCell} ${styles[`semaforo_${getColorForValue(promedioGeneralGrupo, umbrales)}`] || ''}`}>
                  {promedioGeneralGrupo !== null ? promedioGeneralGrupo : '—'}
                  {promedioGeneralGrupo !== null && getAccessibilityIndicator(getColorForValue(promedioGeneralGrupo, umbrales)).icon && (
                    <span className={styles.semaforoIndicator} aria-hidden="true">
                      {getAccessibilityIndicator(getColorForValue(promedioGeneralGrupo, umbrales)).icon}
                    </span>
                  )}
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      )}

      {/* Menú contextual de evaluación */}
      {contextMenu && (
        <div
          className={styles.contextMenu}
          style={{ top: contextMenu.position.y, left: contextMenu.position.x }}
          onClick={(e) => e.stopPropagation()}
          role="menu"
          aria-label="Opciones de evaluación"
        >
          <button
            className={styles.contextMenuItem}
            onClick={() => {
              setSelectedEvalForRubrica(contextMenu.evaluationId);
              setContextMenu(null);
            }}
            role="menuitem"
          >
            <ListChecks size={20} weight="regular" />
            Aplicar rúbrica
          </button>
        </div>
      )}

      {toast && (
        <Toast message={toast.message} variant={toast.variant} onDismiss={() => setToast(null)} />
      )}

      {/* Panel de RubricaApplicator */}
      {selectedEvalForRubrica && (
        <div className={styles.rubricaPanel} ref={rubricaPanelRef}>
          <div className={styles.rubricaPanelHeader}>
            <h3 className={styles.rubricaPanelTitle}>
              <ListChecks size={20} weight="regular" />
              Aplicar rúbrica — {evaluations.find(e => e.id === selectedEvalForRubrica)?.nombre || ''}
            </h3>
            <button
              type="button"
              className={styles.rubricaCloseBtn}
              onClick={handleCloseRubricaPanel}
              aria-label="Cerrar panel de rúbrica"
            >
              <X size={20} weight="bold" />
              Cerrar
            </button>
          </div>

          {loadingRubrica ? (
            <LoadingSpinner label="Cargando rúbrica..." />
          ) : rubricaData ? (
            <RubricaApplicator
              rubrica={rubricaData}
              estudiantes={students}
              onAplicar={handleAplicarRubrica}
            />
          ) : rubricasCatalogo.length > 0 ? (
            <div className={styles.rubricaSelectorContainer}>
              <p className={styles.rubricaSelectorLabel}>
                Esta evaluación no tiene rúbrica vinculada. Selecciona una del catálogo:
              </p>
              <select
                className={styles.rubricaSelectorSelect}
                value={selectedCatalogoRubricaId}
                onChange={(e) => handleCatalogoSelect(e.target.value)}
                aria-label="Seleccionar rúbrica del catálogo"
              >
                <option value="">— Selecciona una rúbrica —</option>
                {rubricasCatalogo.map(r => (
                  <option key={r.id} value={r.id}>{r.nombre}</option>
                ))}
              </select>
            </div>
          ) : (
            <div className={styles.rubricaEmpty}>
              <p>No hay rúbricas disponibles para este grado y asignatura.</p>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

GradeSpreadsheet.propTypes = {
  groupId: PropTypes.string,
  topics: PropTypes.arrayOf(
    PropTypes.shape({
      id: PropTypes.string.isRequired,
      nombre: PropTypes.string.isRequired,
    })
  ),
};
