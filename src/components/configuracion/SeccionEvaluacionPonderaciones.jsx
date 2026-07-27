import { useState, useEffect, useCallback, useRef, useMemo } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { Plus, Trash, FloppyDisk, CheckCircle } from '@phosphor-icons/react';
import { db } from '../../data/db';
import {
  getAreasEvaluacion,
  createAreaEvaluacion,
  deleteAreaEvaluacion,
} from '../../services/ponderacionService';
import styles from './SeccionEvaluacionPonderaciones.module.css';

/**
 * Sección unificada: Áreas de Evaluación + Ponderaciones por Materia.
 *
 * Paso 1: El maestro define los tipos de actividad (Examen, Tareas, etc.)
 * Paso 2: Selecciona una materia y define qué porcentaje vale cada tipo
 *         en ESA materia (pueden variar entre materias).
 *
 * Almacenamiento: db.configuracion clave = 'ponderaciones_por_materia'
 * Formato: JSON { [materiaId]: { [areaId]: number } }
 */
export default function SeccionEvaluacionPonderaciones() {
  // ─── State: Áreas ───────────────────────────────────────────────────────────
  const [areas, setAreas] = useState([]);
  const [nombre, setNombre] = useState('');
  const [fieldError, setFieldError] = useState('');
  const [error, setError] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState(null);
  const [loadingAreas, setLoadingAreas] = useState(false);
  const didMount = useRef(false);

  // ─── State: Ponderaciones ───────────────────────────────────────────────────
  const [selectedMateria, setSelectedMateria] = useState('');
  const [ponderacionesMap, setPonderacionesMap] = useState({}); // { [materiaId]: { [areaId]: number } }
  const [savingPond, setSavingPond] = useState(false);
  const [pondSuccess, setPondSuccess] = useState('');

  // ─── Data: Asignaturas ──────────────────────────────────────────────────────
  const asignaturas = useLiveQuery(() => db.asignaturas.toArray(), []) ?? [];

  // ─── Load áreas ─────────────────────────────────────────────────────────────
  const loadAreas = useCallback(async () => {
    setLoadingAreas(true);
    try {
      const data = await getAreasEvaluacion();
      setAreas(data);
    } catch {
      setError('Error al cargar las áreas de evaluación');
    } finally { setLoadingAreas(false); }
  }, []);

  useEffect(() => {
    if (!didMount.current) { didMount.current = true; loadAreas(); }
  }, [loadAreas]);

  // ─── Load ponderaciones map ─────────────────────────────────────────────────
  useEffect(() => {
    async function load() {
      try {
        const config = await db.configuracion.get('ponderaciones_por_materia');
        if (config?.valor) {
          setPonderacionesMap(JSON.parse(config.valor));
        }
      } catch { /* ignore */ }
    }
    load();
  }, []);

  // ─── Crear área ─────────────────────────────────────────────────────────────
  async function handleCrearArea(e) {
    e.preventDefault();
    const trimmed = nombre.trim();
    if (!trimmed) { setFieldError('El nombre es requerido'); return; }
    if (trimmed.length > 50) { setFieldError('Máximo 50 caracteres'); return; }
    setFieldError(''); setError('');
    try {
      await createAreaEvaluacion(trimmed);
      setNombre('');
      await loadAreas();
    } catch (err) { setError(err.message); }
  }

  // ─── Eliminar área ──────────────────────────────────────────────────────────
  function handleDeleteClick(areaId) {
    if (confirmDeleteId === areaId) handleConfirmDelete(areaId);
    else setConfirmDeleteId(areaId);
  }

  async function handleConfirmDelete(areaId) {
    setError('');
    try {
      await deleteAreaEvaluacion(areaId);
      setConfirmDeleteId(null);
      await loadAreas();
      // Limpiar ponderaciones de esa área en todas las materias
      setPonderacionesMap(prev => {
        const updated = { ...prev };
        for (const matId of Object.keys(updated)) {
          if (updated[matId][String(areaId)] !== undefined) {
            updated[matId] = { ...updated[matId] };
            delete updated[matId][String(areaId)];
          }
        }
        return updated;
      });
    } catch (err) { setError(err.message); setConfirmDeleteId(null); }
  }

  // ─── Ponderaciones por materia ──────────────────────────────────────────────
  const currentPesos = useMemo(() => {
    if (!selectedMateria) return {};
    return ponderacionesMap[selectedMateria] || {};
  }, [selectedMateria, ponderacionesMap]);

  const suma = useMemo(() =>
    Object.values(currentPesos).reduce((acc, v) => acc + (Number(v) || 0), 0),
    [currentPesos]
  );

  const sumaValida = suma === 100;

  function handlePesoChange(areaId, value) {
    const numValue = value === '' ? 0 : Math.max(0, Math.min(100, parseInt(value, 10) || 0));
    setPonderacionesMap(prev => ({
      ...prev,
      [selectedMateria]: { ...(prev[selectedMateria] || {}), [String(areaId)]: numValue },
    }));
    setPondSuccess('');
  }

  async function handleGuardarPonderaciones() {
    if (!sumaValida || !selectedMateria) return;
    setSavingPond(true); setPondSuccess('');
    try {
      await db.configuracion.put({
        clave: 'ponderaciones_por_materia',
        valor: JSON.stringify(ponderacionesMap),
      });
      setPondSuccess(`Ponderaciones de "${asignaturas.find(a => String(a.id) === selectedMateria)?.nombre || ''}" guardadas`);
    } catch (err) { setError(err.message || 'Error al guardar'); }
    finally { setSavingPond(false); }
  }

  // Check which materias already have ponderaciones configured
  const materiasConfiguradas = useMemo(() => {
    const set = new Set();
    for (const [matId, pesos] of Object.entries(ponderacionesMap)) {
      const total = Object.values(pesos).reduce((s, v) => s + (Number(v) || 0), 0);
      if (total === 100) set.add(matId);
    }
    return set;
  }, [ponderacionesMap]);

  return (
    <div className={styles.container}>
      {/* ─── Paso 1: Tipos de actividad ──────────────────────────────────── */}
      <div className={styles.step}>
        <h3 className={styles.stepTitle}>
          <span className={styles.stepNumber}>1</span>
          ¿Cómo evalúas? (tipos de actividad)
        </h3>
        <p className={styles.stepHint}>
          Define los tipos de actividad que usas: examen, tareas, participación, proyectos, etc.
        </p>

        <form className={styles.addForm} onSubmit={handleCrearArea}>
          <div className={styles.inputWrapper}>
            <input
              type="text"
              className={`${styles.input} ${fieldError ? styles.inputError : ''}`}
              value={nombre}
              onChange={(e) => { setNombre(e.target.value); setFieldError(''); }}
              placeholder="Ej: Examen, Tareas, Participación, Proyectos"
              maxLength={50}
              disabled={loadingAreas}
              aria-label="Nombre del tipo de actividad"
            />
            {fieldError && <span className={styles.fieldError}>{fieldError}</span>}
          </div>
          <button type="submit" className={styles.btnAgregar} disabled={loadingAreas || !nombre.trim()}>
            <Plus size={18} weight="bold" /> Agregar
          </button>
        </form>

        {areas.length > 0 && (
          <div className={styles.areaChips}>
            {areas.map(area => (
              <div key={area.id} className={styles.areaChip}>
                <span>{area.nombre}</span>
                {confirmDeleteId === area.id ? (
                  <div className={styles.chipConfirm}>
                    <button type="button" className={styles.chipYes} onClick={() => handleConfirmDelete(area.id)}>Sí</button>
                    <button type="button" className={styles.chipNo} onClick={() => setConfirmDeleteId(null)}>No</button>
                  </div>
                ) : (
                  <button type="button" className={styles.chipDelete} onClick={() => handleDeleteClick(area.id)} aria-label={`Eliminar ${area.nombre}`}>
                    <Trash size={14} />
                  </button>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      {error && <p className={styles.errorMessage}>{error}</p>}

      {/* ─── Paso 2: Ponderaciones por materia ───────────────────────────── */}
      {areas.length > 0 && asignaturas.length > 0 && (
        <div className={styles.step}>
          <h3 className={styles.stepTitle}>
            <span className={styles.stepNumber}>2</span>
            ¿Cuánto vale cada tipo? (por materia)
          </h3>
          <p className={styles.stepHint}>
            Selecciona una materia y define el porcentaje de cada tipo de actividad. Puede variar entre materias.
          </p>

          {/* Materia selector as pills */}
          <div className={styles.materiaPills}>
            {asignaturas.map(asig => {
              const isActive = selectedMateria === String(asig.id);
              const isDone = materiasConfiguradas.has(String(asig.id));
              return (
                <button
                  key={asig.id}
                  type="button"
                  className={`${styles.materiaPill} ${isActive ? styles.materiaPillActive : ''} ${isDone && !isActive ? styles.materiaPillDone : ''}`}
                  onClick={() => setSelectedMateria(String(asig.id))}
                >
                  {isDone && <CheckCircle size={14} weight="fill" className={styles.pillCheck} />}
                  {asig.nombre}
                </button>
              );
            })}
          </div>

          {/* Weight inputs */}
          {selectedMateria && (
            <div className={styles.pesosSection}>
              <div className={styles.pesosGrid}>
                {areas.map(area => (
                  <div key={area.id} className={styles.pesoItem}>
                    <label className={styles.pesoLabel} htmlFor={`peso-${selectedMateria}-${area.id}`}>
                      {area.nombre}
                    </label>
                    <div className={styles.pesoInputWrapper}>
                      <input
                        id={`peso-${selectedMateria}-${area.id}`}
                        type="number"
                        className={styles.pesoInput}
                        value={currentPesos[String(area.id)] || 0}
                        onChange={(e) => handlePesoChange(area.id, e.target.value)}
                        min={0} max={100} step={5}
                        disabled={savingPond}
                      />
                      <span className={styles.pesoUnit}>%</span>
                    </div>
                  </div>
                ))}
              </div>

              <div className={styles.sumaRow}>
                <span className={styles.sumaLabel}>Total:</span>
                <span className={`${styles.sumaValue} ${sumaValida ? styles.sumaValid : styles.sumaInvalid}`}>
                  {suma}%
                </span>
                {!sumaValida && suma > 0 && (
                  <span className={styles.sumaHint}>{suma < 100 ? `Faltan ${100 - suma}%` : `Sobran ${suma - 100}%`}</span>
                )}
                {sumaValida && (
                  <span className={styles.sumaOk}><CheckCircle size={14} weight="fill" /> Listo</span>
                )}
              </div>

              {pondSuccess && <p className={styles.successMessage}>{pondSuccess}</p>}

              <button
                type="button"
                className={styles.btnGuardar}
                onClick={handleGuardarPonderaciones}
                disabled={savingPond || !sumaValida}
              >
                <FloppyDisk size={18} weight="regular" />
                Guardar ponderaciones
              </button>
            </div>
          )}
        </div>
      )}

      {areas.length > 0 && asignaturas.length === 0 && (
        <p className={styles.hintText}>
          Primero agrega tus materias en la sección "Materias y Campos Formativos" para configurar ponderaciones por materia.
        </p>
      )}
    </div>
  );
}
