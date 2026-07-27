import { useState, useMemo, useCallback, useEffect } from 'react';
import {
  Microphone,
  Camera,
  Lightning,
  ListChecks,
  Plus,
} from '@phosphor-icons/react';
import { useCalificacionesSpreadsheet } from '../hooks/useCalificacionesSpreadsheet.js';
import { useKeyboardNavigation } from '../hooks/useKeyboardNavigation.js';
import { useGroupContext } from '../context/GroupContext.jsx';
import { useAppContext } from '../context/AppContext.jsx';
import CalificacionesFilters from '../components/grades/CalificacionesFilters';
import CalificacionesSortControls from '../components/grades/CalificacionesSortControls';
import CalificacionesTable from '../components/grades/CalificacionesTable';
import ExportPDFButton from '../components/grades/ExportPDFButton';
import { GradeVoiceRecorder, GradeImageProcessor, BulkGradeInput } from '../components/grades';
import { LoadingSpinner, EmptyState, Modal, Toast } from '../components/common';
import { createEvaluation } from '../services/evaluationService.js';
import {
  getEvaluationsByTopic,
  getBatchGrades,
  addGrade,
  updateGrade,
  checkDuplicateGrade,
} from '../services';
import { db } from '../data/db.js';
import styles from './CalificacionesScreen.module.css';

/**
 * Pantalla unificada de calificaciones.
 * Vista principal: spreadsheet con filtros, semáforo y exportación PDF.
 * Métodos de captura alternativos: voz, OCR e ingreso masivo (accesibles desde toolbar).
 */
export default function CalificacionesScreen() {
  const { students, topics } = useGroupContext();
  const { activeGroupId } = useAppContext();

  const {
    students: spreadsheetStudents,
    evaluations,
    gradesMap,
    loading,
    filters,
    setFilter,
    sortConfig,
    setSortConfig,
    umbrales,
    saveGrade,
    savingCellKey,
    gruposOptions,
    periodosOptions,
    asignaturasOptions,
    areasOptions,
    temasOptions,
  } = useCalificacionesSpreadsheet();

  // Captura rápida siempre activa (celdas responden a single-click)
  const quickCapture = true;

  // Hook de navegación por teclado
  const {
    focusedCell,
    handleCellKeyDown,
    handleCellSaved,
    columnComplete,
  } = useKeyboardNavigation({ students: spreadsheetStudents, evaluations, gradesMap, quickCapture });

  // Wrapper de saveGrade que también avanza el foco tras guardar
  const handleSaveGradeWithNav = useCallback((studentId, evaluationId, temaId, value) => {
    saveGrade(studentId, evaluationId, temaId, value);
    const rowIndex = spreadsheetStudents.findIndex((s) => s.id === studentId);
    const colIndex = evaluations.findIndex((e) => e.id === evaluationId);
    if (rowIndex !== -1 && colIndex !== -1) {
      handleCellSaved(rowIndex, colIndex);
    }
  }, [saveGrade, spreadsheetStudents, evaluations, handleCellSaved]);

  /** Construye metadata para el encabezado del PDF desde los filtros activos */
  const pdfMetadata = useMemo(() => {
    const grupoOption = gruposOptions.find((g) => g.id === filters.grupoId);
    const periodoOption = periodosOptions.find((p) => p.id === filters.periodoId);
    const asignaturaOption = asignaturasOptions.find((a) => a.id === filters.asignaturaId);

    const today = new Date();
    const fecha = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;

    return {
      grupo: grupoOption?.nombre || grupoOption?.name || '',
      periodo: periodoOption?.nombre || periodoOption?.name || undefined,
      asignatura: asignaturaOption?.nombre || asignaturaOption?.name || undefined,
      fecha,
    };
  }, [filters.grupoId, filters.periodoId, filters.asignaturaId, gruposOptions, periodosOptions, asignaturasOptions]);

  // ─── Estado para modales de captura alternativa ─────────────────────────────
  const [captureModal, setCaptureModal] = useState(null); // 'voz' | 'imagen' | 'masivo' | null
  const [toast, setToast] = useState(null);

  // ─── Estado para quick-add de actividades ───────────────────────────────────
  const [showAddActivity, setShowAddActivity] = useState(false);
  const [addActNombre, setAddActNombre] = useState('');
  const [addActFecha, setAddActFecha] = useState(() => new Date().toISOString().split('T')[0]);
  const [addActTemaId, setAddActTemaId] = useState('');
  const [addActError, setAddActError] = useState('');
  const [addActSaving, setAddActSaving] = useState(false);

  // Estado para selección de tema/evaluación en modales de captura
  const [captureTopicId, setCaptureTopicId] = useState('');
  const [captureEvalId, setCaptureEvalId] = useState('');
  const [captureEvaluations, setCaptureEvaluations] = useState([]);
  const [captureExistingGrades, setCaptureExistingGrades] = useState([]);
  const [loadingCaptureEvals, setLoadingCaptureEvals] = useState(false);

  // Abrir modal pre-llenando con el filtro de tema actual
  const openCaptureModal = useCallback((type) => {
    setCaptureModal(type);
    // Pre-llenar con el tema seleccionado en el spreadsheet si existe
    if (filters.temaId) {
      setCaptureTopicId(filters.temaId);
    }
  }, [filters.temaId]);

  // Cargar evaluaciones cuando se selecciona tema en modal
  useEffect(() => {
    let cancelled = false;
    async function load() {
      if (!captureTopicId) {
        if (!cancelled) {
          setCaptureEvaluations([]);
          setCaptureEvalId('');
        }
        return;
      }
      setLoadingCaptureEvals(true);
      try {
        const data = await getEvaluationsByTopic(captureTopicId);
        if (!cancelled) {
          setCaptureEvaluations(data);
          setCaptureEvalId('');
        }
      } catch {
        if (!cancelled) setCaptureEvaluations([]);
      } finally {
        if (!cancelled) setLoadingCaptureEvals(false);
      }
    }
    load();
    return () => { cancelled = true; };
  }, [captureTopicId]);

  // Cargar calificaciones existentes cuando se selecciona evaluación en modal
  useEffect(() => {
    let cancelled = false;
    async function load() {
      if (!activeGroupId || !captureTopicId || !captureEvalId) {
        if (!cancelled) setCaptureExistingGrades([]);
        return;
      }
      try {
        const data = await getBatchGrades(activeGroupId, captureTopicId, captureEvalId);
        if (!cancelled) setCaptureExistingGrades(data);
      } catch {
        if (!cancelled) setCaptureExistingGrades([]);
      }
    }
    load();
    return () => { cancelled = true; };
  }, [activeGroupId, captureTopicId, captureEvalId]);

  const isCaptureReady = activeGroupId && captureTopicId && captureEvalId;

  // ─── Handlers de captura por voz ────────────────────────────────────────────
  const handleVoiceGradeConfirmed = useCallback(async ({ student, grade }) => {
    if (!captureEvalId || !captureTopicId) {
      setToast({ message: 'Selecciona un tema y evaluación primero', variant: 'error' });
      return;
    }
    try {
      const duplicate = await checkDuplicateGrade(student.id, captureEvalId, captureTopicId);
      if (duplicate) {
        await updateGrade(duplicate.id, { valor: grade });
      } else {
        await addGrade({
          estudianteId: student.id,
          evaluacionId: captureEvalId,
          temaId: captureTopicId,
          valor: grade,
        });
      }
      setToast({ message: `${student.nombre || student.nombreCompleto}: ${grade} registrado`, variant: 'success' });
    } catch (error) {
      setToast({ message: error.message || 'Error al registrar por voz', variant: 'error' });
    }
  }, [captureEvalId, captureTopicId]);

  // ─── Handlers de captura por OCR ────────────────────────────────────────────
  const handleOCRConfirm = useCallback(async (editedResults) => {
    if (!captureEvalId || !captureTopicId) {
      setToast({ message: 'Selecciona un tema y evaluación primero', variant: 'error' });
      return;
    }
    let saved = 0;
    let errors = 0;
    for (const result of editedResults) {
      if (!result.matchedStudentId || result.valor === null) continue;
      try {
        const duplicate = await checkDuplicateGrade(result.matchedStudentId, captureEvalId, captureTopicId);
        if (duplicate) {
          await updateGrade(duplicate.id, { valor: result.valor });
        } else {
          await addGrade({
            estudianteId: result.matchedStudentId,
            evaluacionId: captureEvalId,
            temaId: captureTopicId,
            valor: result.valor,
          });
        }
        saved++;
      } catch {
        errors++;
      }
    }
    setToast({
      message: `${saved} calificación${saved !== 1 ? 'es' : ''} registrada${saved !== 1 ? 's' : ''}${errors > 0 ? `, ${errors} error${errors !== 1 ? 'es' : ''}` : ''}`,
      variant: errors > 0 ? 'warning' : 'success',
    });
    if (saved > 0) setCaptureModal(null);
  }, [captureEvalId, captureTopicId]);

  // Reset selección de captura al cerrar modal
  const handleCloseModal = useCallback(() => {
    setCaptureModal(null);
    setCaptureTopicId('');
    setCaptureEvalId('');
    setCaptureEvaluations([]);
    setCaptureExistingGrades([]);
  }, []);

  // ─── Handler para crear actividad rápida ────────────────────────────────────
  const handleAddActivitySubmit = useCallback(async (e) => {
    e.preventDefault();
    setAddActError('');

    const nombre = addActNombre.trim();
    if (!nombre) {
      setAddActError('Escribe un nombre para la actividad');
      return;
    }
    if (!addActFecha) {
      setAddActError('Selecciona una fecha');
      return;
    }

    // Determinar temaId: usar el seleccionado en el mini-form, o el del filtro activo
    const temaId = addActTemaId || filters.temaId;
    if (!temaId) {
      setAddActError('Selecciona un tema/concepto');
      return;
    }

    setAddActSaving(true);
    try {
      await createEvaluation({
        temaId,
        nombre,
        fecha: addActFecha,
      });

      setAddActNombre('');
      setAddActFecha(new Date().toISOString().split('T')[0]);
      setAddActTemaId('');
      setShowAddActivity(false);
      setToast({ message: `"${nombre}" creada. Aparecerá en la tabla.`, variant: 'success' });
    } catch (err) {
      setAddActError(err.message || 'Error al crear la actividad');
    } finally {
      setAddActSaving(false);
    }
  }, [addActNombre, addActFecha, addActTemaId, filters.temaId]);

  // ─── Selector de tema/evaluación dentro del modal ───────────────────────────
  const renderCaptureSelectors = () => (
    <div className={styles.captureSelectors}>
      <div className={styles.captureField}>
        <label className={styles.captureLabel}>Tema</label>
        <select
          className={styles.captureSelect}
          value={captureTopicId}
          onChange={(e) => setCaptureTopicId(e.target.value)}
        >
          <option value="">Selecciona un tema</option>
          {topics.map((t) => (
            <option key={t.id} value={t.id}>{t.nombre}</option>
          ))}
        </select>
      </div>
      {captureTopicId && (
        <div className={styles.captureField}>
          <label className={styles.captureLabel}>Evaluación</label>
          {loadingCaptureEvals ? (
            <span className={styles.captureLoading}>Cargando...</span>
          ) : (
            <select
              className={styles.captureSelect}
              value={captureEvalId}
              onChange={(e) => setCaptureEvalId(e.target.value)}
            >
              <option value="">Selecciona una evaluación</option>
              {captureEvaluations.map((ev) => (
                <option key={ev.id} value={ev.id}>{ev.nombre}</option>
              ))}
            </select>
          )}
        </div>
      )}
    </div>
  );

  return (
    <div className={styles.screenContainer}>
      <h1 className={styles.title}>Calificaciones</h1>

      <CalificacionesFilters
        filters={filters}
        onFilterChange={setFilter}
        gruposOptions={gruposOptions}
        periodosOptions={periodosOptions}
        asignaturasOptions={asignaturasOptions}
        areasOptions={areasOptions}
        temasOptions={temasOptions}
      />

      <div className={styles.controlsBar}>
        <CalificacionesSortControls
          sortConfig={sortConfig}
          onSortChange={setSortConfig}
        />

        <ExportPDFButton
          students={spreadsheetStudents}
          evaluations={evaluations}
          gradesMap={gradesMap}
          umbrales={umbrales}
          metadata={pdfMetadata}
        />

        {/* Botones de captura alternativa */}
        <div className={styles.captureButtons}>
          <button
            type="button"
            className={styles.captureBtn}
            onClick={() => openCaptureModal('masivo')}
            title="Captura masiva"
            aria-label="Abrir captura masiva de calificaciones"
          >
            <Lightning size={18} weight="regular" />
            <span className={styles.captureBtnLabel}>Masivo</span>
          </button>
          <button
            type="button"
            className={styles.captureBtn}
            onClick={() => openCaptureModal('voz')}
            title="Captura por voz"
            aria-label="Abrir captura por voz de calificaciones"
          >
            <Microphone size={18} weight="regular" />
            <span className={styles.captureBtnLabel}>Voz</span>
          </button>
          <button
            type="button"
            className={styles.captureBtn}
            onClick={() => openCaptureModal('imagen')}
            title="Captura por imagen (OCR)"
            aria-label="Abrir captura por imagen de calificaciones"
          >
            <Camera size={18} weight="regular" />
            <span className={styles.captureBtnLabel}>Imagen</span>
          </button>
        </div>

        {/* Botón agregar actividad */}
        <button
          type="button"
          className={styles.addActivityBtn}
          onClick={() => setShowAddActivity(true)}
          aria-label="Agregar nueva actividad para calificar"
        >
          <Plus size={18} weight="bold" />
          <span className={styles.captureBtnLabel}>Actividad</span>
        </button>
      </div>

      {/* Formulario inline para agregar actividad */}
      {showAddActivity && (
        <div className={styles.addActivityPanel}>
          <form className={styles.addActivityForm} onSubmit={handleAddActivitySubmit}>
            <span className={styles.addActivityTitle}>Nueva actividad para calificar</span>
            <div className={styles.addActivityRow}>
              <input
                type="text"
                className={styles.addActivityInput}
                value={addActNombre}
                onChange={(e) => setAddActNombre(e.target.value)}
                placeholder="Nombre (ej: Examen U3, Tarea semana 5)"
                maxLength={100}
                required
                autoFocus
              />
              <input
                type="date"
                className={styles.addActivityDate}
                value={addActFecha}
                onChange={(e) => setAddActFecha(e.target.value)}
                required
              />
              {/* Selector de tema si no hay uno en los filtros */}
              {!filters.temaId && (
                <select
                  className={styles.addActivitySelect}
                  value={addActTemaId}
                  onChange={(e) => setAddActTemaId(e.target.value)}
                  required
                >
                  <option value="">Tema/Concepto...</option>
                  {topics.map(t => (
                    <option key={t.id} value={t.id}>{t.nombre}</option>
                  ))}
                </select>
              )}
            </div>
            {addActError && <p className={styles.addActivityError}>{addActError}</p>}
            <div className={styles.addActivityActions}>
              <button type="submit" className={styles.addActivitySubmit} disabled={addActSaving}>
                {addActSaving ? 'Creando...' : 'Crear actividad'}
              </button>
              <button
                type="button"
                className={styles.addActivityCancel}
                onClick={() => { setShowAddActivity(false); setAddActError(''); }}
              >
                Cancelar
              </button>
            </div>
          </form>
        </div>
      )}

      <p className={styles.helpHint}>
        Toca cualquier celda para capturar. Usa Enter o Tab para avanzar al siguiente alumno.
      </p>

      {loading && (
        <div className={styles.loadingContainer}>
          <LoadingSpinner label="Cargando calificaciones..." />
        </div>
      )}

      {!loading && !filters.grupoId && (
        <div className={styles.emptyStateContainer}>
          <EmptyState
            icon={ListChecks}
            title="Sin grupo seleccionado"
            message="Selecciona un grupo para ver las calificaciones"
          />
        </div>
      )}

      {!loading && filters.grupoId && (
        <CalificacionesTable
          students={spreadsheetStudents}
          evaluations={evaluations}
          gradesMap={gradesMap}
          umbrales={umbrales}
          onSaveGrade={handleSaveGradeWithNav}
          savingCellKey={savingCellKey}
          onCellKeyDown={handleCellKeyDown}
          focusedCell={focusedCell}
          columnComplete={columnComplete}
        />
      )}

      {/* ─── CTAs post-captura ─────────────────────────────────────────── */}
      {!loading && filters.grupoId && spreadsheetStudents.length > 0 && evaluations.length > 0 && (
        <div className={styles.postCaptureLinks}>
          <a href="/analisis" className={styles.postCaptureLink}>
            📊 Ver análisis del grupo
          </a>
          <a href="/mapa-calor" className={styles.postCaptureLink}>
            🗺️ Ver dominio por concepto
          </a>
          <a href="/reportes-padres" className={styles.postCaptureLink}>
            📝 Generar reportes para padres
          </a>
        </div>
      )}

      {/* ─── Modal: Captura Masiva ─────────────────────────────────────────── */}
      {captureModal === 'masivo' && (
        <Modal
          title="Captura masiva de calificaciones"
          onClose={handleCloseModal}
          size="large"
        >
          {renderCaptureSelectors()}
          {isCaptureReady ? (
            <BulkGradeInput
              students={students}
              evaluationId={captureEvalId}
              topicId={captureTopicId}
              existingGrades={captureExistingGrades}
              onSaveComplete={() => {
                setToast({ message: 'Calificaciones guardadas exitosamente', variant: 'success' });
                handleCloseModal();
              }}
            />
          ) : (
            <p className={styles.captureHint}>
              Selecciona un tema y una evaluación para capturar calificaciones.
            </p>
          )}
        </Modal>
      )}

      {/* ─── Modal: Captura por Voz ────────────────────────────────────────── */}
      {captureModal === 'voz' && (
        <Modal
          title="Registro por voz"
          onClose={handleCloseModal}
          size="large"
        >
          {renderCaptureSelectors()}
          {isCaptureReady ? (
            <GradeVoiceRecorder
              students={students}
              onGradeConfirmed={handleVoiceGradeConfirmed}
            />
          ) : (
            <p className={styles.captureHint}>
              Selecciona un tema y una evaluación para registrar por voz.
            </p>
          )}
        </Modal>
      )}

      {/* ─── Modal: Captura por Imagen (OCR) ───────────────────────────────── */}
      {captureModal === 'imagen' && (
        <Modal
          title="Captura por imagen (OCR)"
          onClose={handleCloseModal}
          size="large"
        >
          {renderCaptureSelectors()}
          {isCaptureReady ? (
            <GradeImageProcessor
              students={students}
              onConfirm={handleOCRConfirm}
            />
          ) : (
            <p className={styles.captureHint}>
              Selecciona un tema y una evaluación para capturar por imagen.
            </p>
          )}
        </Modal>
      )}

      {/* Toast de feedback */}
      {toast && (
        <Toast
          message={toast.message}
          variant={toast.variant}
          onDismiss={() => setToast(null)}
        />
      )}
    </div>
  );
}
