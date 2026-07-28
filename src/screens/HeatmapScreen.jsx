import { useEffect, useState, useMemo } from 'react';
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
 * Pantalla de Mapa de Calor — Dominio por Concepto.
 * Permite visualizar el dominio de conceptos por alumno en un periodo + asignatura.
 * Incluye filtro de concepto para hacer zoom a una columna específica.
 */
export default function HeatmapScreen() {
  const { activeGroupId } = useAppContext();

  const [materias, setMaterias] = useState([]);
  const [loadingMaterias, setLoadingMaterias] = useState(false);

  // Filtro de concepto seleccionado (string vacío = todos)
  const [conceptoFiltro, setConceptoFiltro] = useState('');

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

  // Cargar asignaturas configuradas
  useEffect(() => {
    let cancelled = false;
    async function loadMaterias() {
      setLoadingMaterias(true);
      try {
        const asignaturas = await db.asignaturas.toArray();
        if (!cancelled) setMaterias(asignaturas);
      } catch {
        if (!cancelled) setMaterias([]);
      } finally {
        if (!cancelled) setLoadingMaterias(false);
      }
    }
    loadMaterias();
    return () => { cancelled = true; };
  }, []);

  // Resetear filtros cuando cambia el grupo o la asignatura
  useEffect(() => {
    setMateria('');
    setConceptoFiltro('');
  }, [activeGroupId, setMateria]);

  useEffect(() => {
    setConceptoFiltro('');
  }, [materia, bimestre]);

  // ─── Conceptos únicos disponibles en los datos cargados ─────────────────────
  // Los conceptos vienen de evaluacion.concepto || evaluacion.nombre
  const conceptosUnicos = useMemo(() => {
    if (!data?.conceptos) return [];
    const nombres = data.conceptos.map(c => c.nombre).filter(Boolean);
    return [...new Set(nombres)].sort((a, b) =>
      a.localeCompare(b, 'es', { sensitivity: 'base' })
    );
  }, [data?.conceptos]);

  // ─── Filtrado client-side de columnas ───────────────────────────────────────
  const { filteredConceptos, filteredMatriz } = useMemo(() => {
    if (!data || !conceptoFiltro) {
      return { filteredConceptos: data?.conceptos ?? [], filteredMatriz: data?.matriz ?? [] };
    }

    // Índices de las columnas que coinciden con el filtro
    const indices = data.conceptos.reduce((acc, c, i) => {
      if (c.nombre === conceptoFiltro) acc.push(i);
      return acc;
    }, []);

    const filteredConceptos = indices.map(i => data.conceptos[i]);
    const filteredMatriz = data.matriz.map(fila => indices.map(i => fila[i]));

    return { filteredConceptos, filteredMatriz };
  }, [data, conceptoFiltro]);

  // Alumno seleccionado (para panel lateral)
  const alumnoSeleccionado =
    selectedAlumno && data?.alumnos
      ? data.alumnos.find(a => a.id === selectedAlumno) ?? null
      : null;

  // Hay datos reales para mostrar la tabla
  const hayDatos =
    !loading && !error && materia && data &&
    data.alumnos.length > 0 && data.conceptos.length > 0;

  // ─── Sin grupo activo ────────────────────────────────────────────────────────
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

  const handleRetry = () => {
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

      {/* Selectores: periodo + asignatura */}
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
              {materias.map(asig => (
                <option key={asig.id} value={String(asig.id)}>
                  {asig.nombre}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* ─── Filtro de concepto — chips ──────────────────────────────────── */}
        {hayDatos && conceptosUnicos.length > 1 && (
          <div className={styles.conceptoFilterRow} role="group" aria-label="Filtrar por concepto">
            <span className={styles.conceptoFilterLabel}>Concepto:</span>
            <div className={styles.conceptoChips}>
              <button
                type="button"
                className={`${styles.conceptoChip} ${!conceptoFiltro ? styles.conceptoChipActive : ''}`}
                onClick={() => setConceptoFiltro('')}
                aria-pressed={!conceptoFiltro}
              >
                Todos
              </button>
              {conceptosUnicos.map(nombre => (
                <button
                  key={nombre}
                  type="button"
                  className={`${styles.conceptoChip} ${conceptoFiltro === nombre ? styles.conceptoChipActive : ''}`}
                  onClick={() =>
                    setConceptoFiltro(prev => prev === nombre ? '' : nombre)
                  }
                  aria-pressed={conceptoFiltro === nombre}
                  title={nombre}
                >
                  {nombre}
                </button>
              ))}
            </div>
          </div>
        )}
      </section>

      {/* Cuerpo: tabla + panel lateral */}
      <div className={styles.body}>
        <div className={`${styles.content} ${alumnoSeleccionado ? styles.contentWithPanel : ''}`}>

          {/* Error */}
          {error && !loading && (
            <div className={styles.errorState} role="alert">
              <span className={styles.errorIcon} aria-hidden="true">⚠️</span>
              <p className={styles.errorTitle}>No se pudieron obtener los datos</p>
              <p className={styles.errorText}>{error}</p>
              <button type="button" className={styles.retryButton} onClick={handleRetry}>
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

          {/* Sin asignatura seleccionada */}
          {!loading && !error && !materia && (
            <div className={styles.emptyState} role="status">
              <span className={styles.emptyIcon} aria-hidden="true">📊</span>
              <p className={styles.emptyTitle}>Selecciona una asignatura</p>
              <p className={styles.emptyText}>
                Elige una asignatura del selector para visualizar el dominio de conceptos en este periodo.
              </p>
            </div>
          )}

          {/* Sin datos para la combinación */}
          {!loading && !error && materia && data &&
            (data.alumnos.length === 0 || data.conceptos.length === 0) && (
            <div className={styles.emptyState} role="status">
              <span className={styles.emptyIcon} aria-hidden="true">📋</span>
              <p className={styles.emptyTitle}>Sin datos disponibles</p>
              <p className={styles.emptyText}>
                No hay datos registrados para esta combinación. Registra evaluaciones con
                un concepto asignado para verlos aquí.
              </p>
            </div>
          )}

          {/* Sin resultados tras filtrar */}
          {hayDatos && filteredConceptos.length === 0 && (
            <div className={styles.emptyState} role="status">
              <span className={styles.emptyIcon} aria-hidden="true">🔍</span>
              <p className={styles.emptyTitle}>Sin resultados</p>
              <p className={styles.emptyText}>
                No hay evaluaciones con el concepto "{conceptoFiltro}". Prueba con otro.
              </p>
            </div>
          )}

          {/* Tabla */}
          {hayDatos && filteredConceptos.length > 0 && (
            <HeatmapTable
              alumnos={data.alumnos}
              conceptos={filteredConceptos}
              matriz={filteredMatriz}
              selectedAlumnoId={selectedAlumno}
              onSelectAlumno={id =>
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
