import { useRef, useState, useEffect, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../data/db.js';
import { useReportes } from '../hooks/useReportes.js';
import { buildSpreadsheetLink } from '../services/deepLinkService.js';
import { getCorrelacionGrupo } from '../services/correlacionService.js';
import { aplicarAgrupaciones, getAgrupacionesConAsignaturas } from '../services/agrupacionReportesService.js';
import { calcularPromediosPorPeriodo } from '../services/promedioService.js';
import {
  ReporteCard,
  AsistenciaPieChart,
  CalificacionesRadarChart,
  AreasBarChart,
  ObservacionesPanel,
  ExportPDFButton,
  CorrelacionAlertPanel,
  EvolucionLineChart,
  AgrupacionToggle,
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
    periodosOptions,
  } = useReportes();

  // Estado para la correlación asistencia-calificaciones
  const [correlacionData, setCorrelacionData] = useState(null);
  const [correlacionLoading, setCorrelacionLoading] = useState(false);

  // Estado para la gráfica de evolución trimestral
  const [evolucionData, setEvolucionData] = useState([]);

  // Estado para agrupación de asignaturas en reportes (req 8.1-8.5)
  const [agrupacionActiva, setAgrupacionActiva] = useState(false);
  const [agrupaciones, setAgrupaciones] = useState([]);

  // Obtener datos de correlación cuando cambian grupo y periodo
  useEffect(() => {
    if (!grupo || !bimestre) {
      setCorrelacionData(null);
      return;
    }

    let cancelled = false;
    setCorrelacionLoading(true);

    getCorrelacionGrupo(grupo, String(bimestre))
      .then((result) => {
        if (!cancelled) {
          setCorrelacionData(result);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setCorrelacionData(null);
        }
      })
      .finally(() => {
        if (!cancelled) {
          setCorrelacionLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [grupo, bimestre]);

  // Cargar agrupaciones configuradas al montar (req 8.1, 8.4)
  useEffect(() => {
    let cancelled = false;

    getAgrupacionesConAsignaturas()
      .then((result) => {
        if (!cancelled) {
          setAgrupaciones(result);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setAgrupaciones([]);
        }
      });

    return () => {
      cancelled = true;
    };
  }, []);

  // Obtener datos de evolución trimestral cuando cambian grupo, alumno o periodos
  useEffect(() => {
    if (!grupo || !periodosOptions || periodosOptions.length === 0) {
      setEvolucionData([]);
      return;
    }

    let cancelled = false;

    async function loadEvolucionData() {
      try {
        // Obtener materias del grupo
        const materias = await db.temas
          .where('grupoId')
          .equals(grupo)
          .toArray();

        if (materias.length === 0) {
          if (!cancelled) setEvolucionData([]);
          return;
        }

        // Obtener todos los estudiantes activos del grupo
        const estudiantesGrupo = await db.estudiantes
          .where('grupoId')
          .equals(grupo)
          .filter((e) => e.activo !== false)
          .toArray();

        const estudianteIdsGrupo = estudiantesGrupo.map((e) => e.id);

        if (estudianteIdsGrupo.length === 0) {
          if (!cancelled) setEvolucionData([]);
          return;
        }

        const materiaIds = materias.map((m) => m.id);

        // Para cada periodo, obtener calificaciones del grupo y del alumno
        const datosGrupoPorPeriodo = [];
        const datosAlumnoPorPeriodo = [];

        for (const periodo of periodosOptions) {
          const periodoId = periodo.id;

          // Obtener evaluaciones de este periodo para las materias del grupo
          const evaluaciones = await db.evaluaciones
            .where('temaId')
            .anyOf(materiaIds)
            .toArray();

          const evaluacionesPeriodo = evaluaciones.filter(
            (e) => e.periodoId === periodoId || e.periodoId === String(periodoId)
          );

          if (evaluacionesPeriodo.length === 0) {
            datosGrupoPorPeriodo.push({ periodoId: String(periodoId), calificaciones: [] });
            datosAlumnoPorPeriodo.push({ periodoId: String(periodoId), calificaciones: [] });
            continue;
          }

          const evaluacionIds = evaluacionesPeriodo.map((e) => e.id);

          // Obtener calificaciones para esas evaluaciones
          const calificaciones = await db.calificaciones
            .where('evaluacionId')
            .anyOf(evaluacionIds)
            .toArray();

          // Calificaciones del grupo (todos los estudiantes activos)
          const califsGrupo = calificaciones
            .filter((c) => estudianteIdsGrupo.includes(c.estudianteId))
            .map((c) => Number(c.valor));

          datosGrupoPorPeriodo.push({ periodoId: String(periodoId), calificaciones: califsGrupo });

          // Calificaciones del alumno seleccionado (si hay uno)
          if (alumno) {
            const califsAlumno = calificaciones
              .filter((c) => c.estudianteId === alumno)
              .map((c) => Number(c.valor));
            datosAlumnoPorPeriodo.push({ periodoId: String(periodoId), calificaciones: califsAlumno });
          } else {
            datosAlumnoPorPeriodo.push({ periodoId: String(periodoId), calificaciones: [] });
          }
        }

        // Calcular promedios por periodo
        const promediosGrupo = calcularPromediosPorPeriodo(datosGrupoPorPeriodo);
        const promediosAlumno = alumno
          ? calcularPromediosPorPeriodo(datosAlumnoPorPeriodo)
          : [];

        // Construir datos para el chart
        const chartData = periodosOptions.map((periodo, index) => {
          const grupoPromedio = promediosGrupo[index]?.promedio ?? null;
          const alumnoPromedio = alumno && promediosAlumno[index]
            ? promediosAlumno[index].promedio
            : null;

          return {
            periodo: periodo.nombre,
            promedioAlumno: alumnoPromedio,
            promedioGrupo: grupoPromedio,
          };
        });

        if (!cancelled) {
          setEvolucionData(chartData);
        }
      } catch {
        if (!cancelled) {
          setEvolucionData([]);
        }
      }
    }

    loadEvolucionData();

    return () => {
      cancelled = true;
    };
  }, [grupo, alumno, periodosOptions]);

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

  // Datos del RadarChart transformados cuando la agrupación está activa (req 8.2)
  const datosRadarChart = useMemo(() => {
    if (!reporteData?.calificacionesPorMateria) return [];

    const calificacionesOriginales = reporteData.calificacionesPorMateria;

    if (agrupacionActiva && agrupaciones.length > 0) {
      // Map materiaId → asignaturaId para compatibilidad con aplicarAgrupaciones
      const calificacionesParaAgrupar = calificacionesOriginales.map((c) => ({
        asignaturaId: c.materiaId,
        nombre: c.nombre,
        promedio: c.promedio,
      }));

      const agrupadas = aplicarAgrupaciones(calificacionesParaAgrupar, agrupaciones);

      // Convertir de vuelta al formato que espera CalificacionesRadarChart
      return agrupadas
        .filter((c) => c.promedio !== null)
        .map((c) => ({
          materiaId: c.nombre,
          nombre: c.nombre,
          promedio: c.promedio,
        }));
    }

    return calificacionesOriginales;
  }, [reporteData?.calificacionesPorMateria, agrupacionActiva, agrupaciones]);

  const tieneRadar =
    datosRadarChart && datosRadarChart.length >= 2;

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

          {/* Selector de periodo */}
          <div className={styles.selectorGroup}>
            <label className={styles.selectorLabel} htmlFor="bimestre-select">
              Periodo
            </label>
            <select
              id="bimestre-select"
              className={styles.select}
              value={bimestre}
              onChange={(e) => {
                const val = e.target.value;
                setBimestre(isNaN(val) ? val : Number(val));
              }}
              disabled={loading}
              aria-label="Seleccionar periodo"
            >
              {(periodosOptions && periodosOptions.length > 0
                ? periodosOptions
                : [
                    { id: 1, nombre: 'Bimestre 1' },
                    { id: 2, nombre: 'Bimestre 2' },
                    { id: 3, nombre: 'Bimestre 3' },
                    { id: 4, nombre: 'Bimestre 4' },
                    { id: 5, nombre: 'Bimestre 5' },
                  ]
              ).map((periodo) => (
                <option key={periodo.id} value={periodo.id}>
                  {periodo.nombre}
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

      {/* Toggle de vista por agrupación (req 8.1, 8.4) */}
      <div className={styles.toggleSection}>
        <AgrupacionToggle
          activo={agrupacionActiva}
          onChange={setAgrupacionActiva}
          disabled={agrupaciones.length === 0}
          tooltip="Configure agrupaciones en el Centro de Configuración"
        />
      </div>

      {/* Botón de exportar PDF (req 7.1, 7.5) y enlace a calificaciones (req 10.1, 10.2) */}
      <div className={styles.actions}>
        <ExportPDFButton
          onClick={handleExportPDF}
          disabled={!reporteData || exporting}
          loading={exporting}
        />
        {grupo && bimestre && (
          <Link
            to={buildSpreadsheetLink({
              grupoId: grupo,
              periodoId: String(bimestre),
            })}
            className={styles.deepLink}
            aria-label="Ver calificaciones en el spreadsheet"
          >
            Ver calificaciones
          </Link>
        )}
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

            {/* Panel de alertas de correlación asistencia-calificaciones (req 6.1-6.5) */}
            {!correlacionLoading && correlacionData && (
              <CorrelacionAlertPanel
                mensaje={correlacionData.mensaje}
                diferencia={correlacionData.diferencia}
                hayAlerta={correlacionData.hayAlerta}
                sinDatos={correlacionData.totalEstudiantes === 0 || correlacionData.mensaje.includes('Sin datos')}
              />
            )}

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
                    calificacionesPorMateria={datosRadarChart}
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

            {/* Gráfica de evolución trimestral (req 5.1, 5.2, 5.3) */}
            <section className={styles.chartCard} aria-label="Evolución trimestral">
              <h3 className={styles.chartTitle}>Evolución por Periodo</h3>
              <EvolucionLineChart
                data={evolucionData}
                mostrarAlumno={!!alumno}
              />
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
