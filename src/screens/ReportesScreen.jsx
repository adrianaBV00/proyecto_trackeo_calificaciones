import { useRef } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../data/db.js';
import { useReportes } from '../hooks/useReportes.js';
import {
  ReporteCard,
  AsistenciaPieChart,
  CalificacionesRadarChart,
  AreasBarChart,
  ObservacionesPanel,
  ExportPDFButton,
} from '../components/reportes/index.js';
import styles from './ReportesScreen.module.css';

/**
 * Pantalla de Reportes Visuales.
 * Permite al maestro generar reportes de rendimiento por grupo, bimestre y alumno,
 * visualizar gráficas de asistencia, calificaciones por materia y por área,
 * agregar observaciones y exportar a PDF.
 *
 * Requisitos: 5.1, 5.4, 6.7, 7.1, 7.2, 7.3, 7.4, 7.5
 */
export default function ReportesScreen() {
  const reportRef = useRef(null);

  const {
    reporteData,
    loading,
    grupo,
    setGrupo,
    bimestre,
    setBimestre,
    alumno,
    setAlumno,
    observaciones,
    setObservaciones,
    saveObservaciones,
    exportPDF,
    exporting,
  } = useReportes();

  // Obtener lista de grupos del maestro
  const grupos = useLiveQuery(() => db.grupos.toArray(), []) ?? [];

  // Obtener lista de estudiantes del grupo seleccionado
  const estudiantes = useLiveQuery(
    () =>
      grupo
        ? db.estudiantes
            .where('grupoId')
            .equals(grupo)
            .filter((e) => e.activo !== false)
            .sortBy('nombreCompleto')
        : [],
    [grupo]
  ) ?? [];

  // Obtener nombre del grupo activo para metadatos del PDF
  const grupoActivo = grupos.find((g) => g.id === grupo);

  // Obtener nombre del alumno seleccionado
  const alumnoActivo = alumno
    ? estudiantes.find((e) => e.id === alumno)
    : null;

  // Determinar si hay datos suficientes para cada gráfica
  const tieneAsistencia =
    reporteData?.asistencia &&
    Object.values(reporteData.asistencia).some((v) => v > 0);

  const tieneRadar =
    reporteData?.calificacionesPorMateria &&
    Object.keys(reporteData.calificacionesPorMateria).length >= 2;

  const tieneBarras =
    reporteData?.calificacionesPorArea &&
    Object.keys(reporteData.calificacionesPorArea).length > 0;

  // Manejar exportación PDF
  const handleExportPDF = () => {
    const nombre = alumnoActivo
      ? alumnoActivo.nombreCompleto
      : grupoActivo?.nombre || 'Grupo';

    exportPDF(reportRef, {
      nombre,
      bimestre,
      fecha: new Date().toLocaleDateString('es-MX'),
      maestro: '', // Se podría obtener del contexto de auth
    });
  };

  return (
    <div className={styles.screen}>
      {/* Cabecera */}
      <header className={styles.header}>
        <h1 className={styles.title}>Reportes</h1>
        <p className={styles.subtitle}>
          Genera reportes de rendimiento con gráficas y exporta a PDF
        </p>
      </header>

      {/* Selectores: grupo, bimestre, alumno (req 5.1) */}
      <section className={styles.selectors} aria-label="Filtros del reporte">
        <div className={styles.selectorRow}>
          {/* Selector de grupo */}
          <div className={styles.selectorGroup}>
            <label className={styles.selectorLabel} htmlFor="grupo-select">
              Grupo
            </label>
            <select
              id="grupo-select"
              className={styles.select}
              value={grupo || ''}
              onChange={(e) => {
                setGrupo(e.target.value || null);
                setAlumno(null);
              }}
              disabled={loading}
              aria-label="Seleccionar grupo"
            >
              <option value="">— Selecciona un grupo —</option>
              {grupos.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.nombre} {g.grado ? `(${g.grado})` : ''}
                </option>
              ))}
            </select>
          </div>

          {/* Selector de bimestre */}
          <div className={styles.selectorGroup}>
            <label className={styles.selectorLabel} htmlFor="bimestre-select">
              Bimestre
            </label>
            <select
              id="bimestre-select"
              className={styles.select}
              value={bimestre}
              onChange={(e) => setBimestre(Number(e.target.value))}
              disabled={loading}
              aria-label="Seleccionar bimestre"
            >
              {[1, 2, 3, 4, 5].map((b) => (
                <option key={b} value={b}>
                  Bimestre {b}
                </option>
              ))}
            </select>
          </div>

          {/* Selector de alumno (con opción "Todos") */}
          <div className={styles.selectorGroup}>
            <label className={styles.selectorLabel} htmlFor="alumno-select">
              Alumno
            </label>
            <select
              id="alumno-select"
              className={styles.select}
              value={alumno || ''}
              onChange={(e) => setAlumno(e.target.value || null)}
              disabled={loading || !grupo}
              aria-label="Seleccionar alumno"
            >
              <option value="">Todos (reporte grupal)</option>
              {estudiantes.map((e) => (
                <option key={e.id} value={e.id}>
                  {e.nombreCompleto}
                </option>
              ))}
            </select>
          </div>
        </div>
      </section>

      {/* Botón de exportar PDF (req 7.1, 7.5) */}
      <div className={styles.actions}>
        <ExportPDFButton
          onClick={handleExportPDF}
          disabled={!reporteData || exporting}
          loading={exporting}
        />
      </div>

      {/* Contenido del reporte */}
      <div className={styles.reportContainer} ref={reportRef}>
        {/* Estado de carga */}
        {loading && (
          <div className={styles.loadingState} role="status" aria-live="polite">
            <div className={styles.spinner} aria-hidden="true" />
            <p className={styles.loadingText}>Cargando reporte...</p>
          </div>
        )}

        {/* Sin datos suficientes (req 5.4) */}
        {!loading && !reporteData && grupo && (
          <div className={styles.emptyState} role="status">
            <span className={styles.emptyIcon} aria-hidden="true">📊</span>
            <p className={styles.emptyTitle}>Sin datos suficientes</p>
            <p className={styles.emptyText}>
              No hay datos suficientes para generar el reporte con la selección actual.
              Registra calificaciones para ver los resultados.
            </p>
          </div>
        )}

        {/* Sin grupo seleccionado */}
        {!loading && !grupo && (
          <div className={styles.emptyState} role="status">
            <span className={styles.emptyIcon} aria-hidden="true">🏫</span>
            <p className={styles.emptyTitle}>Selecciona un grupo</p>
            <p className={styles.emptyText}>
              Elige un grupo del selector para generar el reporte de rendimiento.
            </p>
          </div>
        )}

        {/* Reporte con datos */}
        {!loading && reporteData && (
          <div className={styles.reportContent}>
            {/* Tarjeta de promedio (req 5.2, 5.3) */}
            <ReporteCard
              nombre={
                alumnoActivo
                  ? alumnoActivo.nombreCompleto
                  : grupoActivo?.nombre || 'Grupo'
              }
              bimestre={bimestre}
              promedio={reporteData.promedio}
              materiasCount={reporteData.materiasCount}
              esGrupal={!alumno}
            />

            {/* Gráficas (req 6.1, 6.2, 6.3, 6.7) */}
            <section className={styles.chartsGrid} aria-label="Gráficas del reporte">
              {/* Pie chart de asistencia */}
              {tieneAsistencia ? (
                <div className={styles.chartCard}>
                  <h3 className={styles.chartTitle}>Asistencia</h3>
                  <AsistenciaPieChart data={reporteData.asistencia} />
                </div>
              ) : (
                <div className={styles.chartCard}>
                  <h3 className={styles.chartTitle}>Asistencia</h3>
                  <div className={styles.noDataMessage} role="status">
                    <span className={styles.noDataIcon} aria-hidden="true">📅</span>
                    <p className={styles.noDataText}>
                      No hay registros de asistencia para este periodo.
                    </p>
                  </div>
                </div>
              )}

              {/* Radar chart de calificaciones por materia */}
              {tieneRadar ? (
                <div className={styles.chartCard}>
                  <h3 className={styles.chartTitle}>Calificaciones por Materia</h3>
                  <CalificacionesRadarChart
                    data={reporteData.calificacionesPorMateria}
                  />
                </div>
              ) : (
                <div className={styles.chartCard}>
                  <h3 className={styles.chartTitle}>Calificaciones por Materia</h3>
                  <div className={styles.noDataMessage} role="status">
                    <span className={styles.noDataIcon} aria-hidden="true">📈</span>
                    <p className={styles.noDataText}>
                      Se necesitan calificaciones en al menos 2 materias para mostrar esta gráfica.
                    </p>
                  </div>
                </div>
              )}

              {/* Bar chart de calificaciones por área de evaluación */}
              {tieneBarras ? (
                <div className={styles.chartCard}>
                  <h3 className={styles.chartTitle}>Calificaciones por Área</h3>
                  <AreasBarChart data={reporteData.calificacionesPorArea} />
                </div>
              ) : (
                <div className={styles.chartCard}>
                  <h3 className={styles.chartTitle}>Calificaciones por Área</h3>
                  <div className={styles.noDataMessage} role="status">
                    <span className={styles.noDataIcon} aria-hidden="true">📊</span>
                    <p className={styles.noDataText}>
                      No hay calificaciones registradas para mostrar esta gráfica.
                    </p>
                  </div>
                </div>
              )}
            </section>

            {/* Panel de observaciones (req 6.5, 6.6) */}
            <ObservacionesPanel
              value={observaciones}
              onChange={setObservaciones}
              onBlur={saveObservaciones}
              maxLength={500}
            />
          </div>
        )}
      </div>
    </div>
  );
}
