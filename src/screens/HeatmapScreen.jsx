import { useEffect, useState } from 'react';
import { useAppContext } from '../context/AppContext.jsx';
import { db } from '../data/db.js';
import { useHeatmap } from '../hooks/useHeatmap.js';
import {
  BimestreSelector,
  HeatmapTable,
  HeatmapSidePanel,
} from '../components/heatmap/index.js';
import styles from './HeatmapScreen.module.css';

/**
 * Pantalla de Mapa de Calor.
 * Permite al maestro visualizar el dominio de conceptos por alumno
 * en una combinación de bimestre + materia del grupo activo.
 *
 * Requisitos: 3.1, 3.2, 3.3, 3.4, 3.5
 */
export default function HeatmapScreen() {
  const { activeGroupId } = useAppContext();

  // Lista de asignaturas (materias reales, no conceptos/temas)
  const [materias, setMaterias] = useState([]);
  const [loadingMaterias, setLoadingMaterias] = useState(false);

  const {
    data,
    loading,
    error,
    bimestre,
    setBimestre,
    materia,
    setMateria,
    selectedAlumno,
    setSelectedAlumno,
    observaciones,
    saveObservaciones,
    periodosOptions,
  } = useHeatmap();

  // Cargar asignaturas configuradas (materias reales)
  useEffect(() => {
    let cancelled = false;

    async function loadMaterias() {
      setLoadingMaterias(true);
      try {
        const asignaturas = await db.asignaturas.toArray();
        if (!cancelled) {
          setMaterias(asignaturas);
        }
      } catch {
        if (!cancelled) {
          setMaterias([]);
        }
      } finally {
        if (!cancelled) {
          setLoadingMaterias(false);
        }
      }
    }

    loadMaterias();

    return () => {
      cancelled = true;
    };
  }, []);

  // Resetear materia cuando cambia el grupo
  useEffect(() => {
    setMateria('');
  }, [activeGroupId, setMateria]);

  // Objeto alumno seleccionado (para el panel lateral)
  const alumnoSeleccionado =
    selectedAlumno && data?.alumnos
      ? data.alumnos.find((a) => a.id === selectedAlumno) ?? null
      : null;

  // ─── Sin grupo activo ───────────────────────────────────────────────────────
  if (!activeGroupId) {
    return (
      <div className={styles.screen}>
        <header className={styles.header}>
          <h1 className={styles.title}>Mapa de Calor</h1>
        </header>
        <div className={styles.emptyState} role="status">
          <span className={styles.emptyIcon} aria-hidden="true">🏫</span>
          <p className={styles.emptyTitle}>Sin grupo activo</p>
          <p className={styles.emptyText}>
            Selecciona un grupo en la pantalla de inicio para ver el mapa de calor.
          </p>
        </div>
      </div>
    );
  }

  // ─── Estado de error (req 3.5) ──────────────────────────────────────────────
  const handleRetry = () => {
    // Forzar recarga reseteando y restableciendo la materia
    const currentMateria = materia;
    setMateria('');
    setTimeout(() => setMateria(currentMateria), 50);
  };

  return (
    <div className={styles.screen}>
      {/* Cabecera */}
      <header className={styles.header}>
        <h1 className={styles.title}>Dominio por Concepto</h1>
        <p className={styles.subtitle}>
          Visualiza el dominio de conceptos por alumno y asignatura
        </p>
      </header>

      {/* Selectores: bimestre + materia (req 3.1) */}
      <section className={styles.selectors} aria-label="Filtros del mapa de calor">
        <div className={styles.selectorRow}>
          <div className={styles.selectorGroup}>
            <span className={styles.selectorLabel}>Periodo</span>
            <BimestreSelector
              value={bimestre}
              onChange={setBimestre}
              disabled={loading}
              periodos={periodosOptions}
            />
          </div>

          <div className={styles.selectorGroup}>
            <label className={styles.selectorLabel} htmlFor="materia-select">
              Asignatura
            </label>
            <select
              id="materia-select"
              className={styles.materiaSelect}
              value={materia}
              onChange={(e) => {
                setMateria(e.target.value);
                setSelectedAlumno(null);
              }}
              disabled={loading || loadingMaterias}
              aria-label="Seleccionar asignatura"
            >
              <option value="">— Selecciona una asignatura —</option>
              {materias.map((asig) => (
                <option key={asig.id} value={String(asig.id)}>
                  {asig.nombre}
                </option>
              ))}
            </select>
          </div>
        </div>
      </section>

      {/* Cuerpo principal */}
      <div className={styles.body}>
        {/* Área de contenido principal (tabla) */}
        <div className={`${styles.content} ${alumnoSeleccionado ? styles.contentWithPanel : ''}`}>

          {/* Error (req 3.5) */}
          {error && !loading && (
            <div className={styles.errorState} role="alert">
              <span className={styles.errorIcon} aria-hidden="true">⚠️</span>
              <p className={styles.errorTitle}>No se pudieron obtener los datos</p>
              <p className={styles.errorText}>{error}</p>
              <button
                type="button"
                className={styles.retryButton}
                onClick={handleRetry}
              >
                Reintentar
              </button>
            </div>
          )}

          {/* Carga */}
          {loading && (
            <div className={styles.loadingState} role="status" aria-live="polite">
              <div className={styles.spinner} aria-hidden="true" />
              <p className={styles.loadingText}>Cargando mapa de calor...</p>
            </div>
          )}

          {/* Sin materia seleccionada (req 3.4) */}
          {!loading && !error && !materia && (
            <div className={styles.emptyState} role="status">
              <span className={styles.emptyIcon} aria-hidden="true">📊</span>
              <p className={styles.emptyTitle}>Selecciona una asignatura</p>
              <p className={styles.emptyText}>
                Elige una asignatura del selector para visualizar el dominio de conceptos en este periodo.
              </p>
            </div>
          )}

          {/* Sin datos para la combinación (req 3.3) */}
          {!loading && !error && materia && data &&
            (data.alumnos.length === 0 || data.conceptos.length === 0) && (
            <div className={styles.emptyState} role="status">
              <span className={styles.emptyIcon} aria-hidden="true">📋</span>
              <p className={styles.emptyTitle}>Sin datos disponibles</p>
              <p className={styles.emptyText}>
                No hay datos registrados para la combinación del periodo seleccionado y la
                materia seleccionada. Registra evaluaciones para ver el mapa de calor.
              </p>
            </div>
          )}

          {/* Tabla (req 3.2) */}
          {!loading && !error && materia && data &&
            data.alumnos.length > 0 && data.conceptos.length > 0 && (
            <HeatmapTable
              alumnos={data.alumnos}
              conceptos={data.conceptos}
              matriz={data.matriz}
              selectedAlumnoId={selectedAlumno}
              onSelectAlumno={(id) =>
                setSelectedAlumno(id === selectedAlumno ? null : id)
              }
            />
          )}
        </div>

        {/* Panel lateral de observaciones */}
        {alumnoSeleccionado && (
          <HeatmapSidePanel
            alumno={alumnoSeleccionado}
            observaciones={observaciones}
            onSave={saveObservaciones}
            onClose={() => setSelectedAlumno(null)}
          />
        )}
      </div>
    </div>
  );
}
