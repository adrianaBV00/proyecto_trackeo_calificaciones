import { useState, useEffect, useMemo, useCallback } from 'react';
import {
  Radar,
  RadarChart,
  PolarGrid,
  PolarAngleAxis,
  PolarRadiusAxis,
  ResponsiveContainer,
  Tooltip,
} from 'recharts';
import {
  ChartBar,
  PlusCircle,
  FloppyDisk,
  X,
  Smiley,
  SmileyMeh,
  SmileySad,
  CalendarCheck,
  ArrowRight,
} from '@phosphor-icons/react';
import { useNavigate } from 'react-router-dom';
import { useAppContext } from '../context/AppContext.jsx';
import { useGroupContext } from '../context/GroupContext.jsx';
import { EmptyState, LoadingSpinner, Toast } from '../components/common';
import {
  getUmbralesColor,
  getColorForValue,
} from '../services/calificacionesSpreadsheetService.js';
import { getAttendanceHistory } from '../services/attendanceService.js';
import { getPeriodosGlobales } from '../services/periodosGlobalesService.js';
import { db } from '../data/db.js';
import styles from './AnalisisScreen.module.css';

/**
 * Pantalla de Análisis y Gráficas — vista por grupo y periodo.
 * Diseñada para maestros de primaria: visual, rápida, amigable.
 */
export default function AnalisisScreen() {
  const { activeGroupId } = useAppContext();
  const { group } = useGroupContext();
  const navigate = useNavigate();

  // ─── State ──────────────────────────────────────────────────────────────────
  const [periodoId, setPeriodoId] = useState('');
  const [periodosOptions, setPeriodosOptions] = useState([]);
  const [loading, setLoading] = useState(false);
  const [umbrales, setUmbrales] = useState({ verde: 8, amarillo: 6 });

  // Data
  const [asignaturas, setAsignaturas] = useState([]);
  const [areas, setAreas] = useState([]);
  const [radarData, setRadarData] = useState([]);
  const [promedioGeneral, setPromedioGeneral] = useState(null);
  const [totalEvals, setTotalEvals] = useState(0);
  const [heatmapData, setHeatmapData] = useState([]);
  const [attendance, setAttendance] = useState(null);

  // Observaciones
  const [observaciones, setObservaciones] = useState('');
  const [showObsEditor, setShowObsEditor] = useState(false);
  const [obsText, setObsText] = useState('');
  const [savingObs, setSavingObs] = useState(false);

  const [toast, setToast] = useState(null);

  // ─── Load periodos ──────────────────────────────────────────────────────────
  useEffect(() => {
    async function load() {
      try {
        const periodos = await getPeriodosGlobales();
        setPeriodosOptions(periodos.map(p => ({
          id: String(p.id), nombre: p.nombre,
          fechaInicio: p.fechaInicio, fechaFin: p.fechaFin,
        })));
        if (periodos.length > 0) {
          const hoy = new Date().toISOString().split('T')[0];
          const activo = periodos.find(p => hoy >= p.fechaInicio && hoy <= p.fechaFin);
          setPeriodoId(String((activo || periodos[0]).id));
        }
      } catch {
        setPeriodosOptions([]);
      }
    }
    load();
  }, []);

  // ─── Load umbrales ──────────────────────────────────────────────────────────
  useEffect(() => {
    getUmbralesColor().then(setUmbrales).catch(() => {});
  }, []);

  // ─── Load main data ─────────────────────────────────────────────────────────
  useEffect(() => {
    if (!activeGroupId || !periodoId) {
      setRadarData([]); setPromedioGeneral(null);
      setHeatmapData([]); setAttendance(null); setTotalEvals(0);
      return;
    }

    let cancelled = false;

    async function loadAll() {
      setLoading(true);
      try {
        const [asigs, areasDB, temas, allEvals, allGrades, students] = await Promise.all([
          db.asignaturas.toArray(),
          db.areasEvaluacion.toArray(),
          db.temas.where('grupoId').equals(activeGroupId).toArray(),
          db.evaluaciones.toArray(),
          db.calificaciones.toArray(),
          db.estudiantes.where('grupoId').equals(activeGroupId).and(s => s.activo === true).toArray(),
        ]);

        if (cancelled) return;
        setAsignaturas(asigs);
        setAreas(areasDB);

        const temaIds = temas.map(t => t.id);

        // Evaluaciones del grupo en el periodo
        const evalsPeriodo = allEvals.filter(
          e => temaIds.includes(e.temaId) && (e.periodoId === periodoId || String(e.periodoId) === periodoId)
        );
        setTotalEvals(evalsPeriodo.length);

        const evalIds = evalsPeriodo.map(e => e.id);
        const studentIds = students.map(s => s.id);

        // Calificaciones
        const grades = allGrades.filter(
          g => evalIds.includes(g.evaluacionId) && studentIds.includes(g.estudianteId)
        );

        // Promedio general
        const allValues = grades.filter(g => g.valor !== null && g.valor !== undefined).map(g => Number(g.valor));
        setPromedioGeneral(allValues.length > 0
          ? Math.round((allValues.reduce((s, v) => s + v, 0) / allValues.length) * 10) / 10
          : null
        );

        // Radar por asignatura
        const asigPromedios = asigs.map(asig => {
          const temasAsig = temas.filter(t => String(t.asignaturaId) === String(asig.id));
          const temasAsigIds = temasAsig.map(t => t.id);
          const evalsAsig = evalsPeriodo.filter(e => temasAsigIds.includes(e.temaId));
          const evalIdsAsig = evalsAsig.map(e => e.id);
          const gradesAsig = grades.filter(g => evalIdsAsig.includes(g.evaluacionId));
          const values = gradesAsig.filter(g => g.valor !== null).map(g => Number(g.valor));
          const avg = values.length > 0
            ? Math.round((values.reduce((s, v) => s + v, 0) / values.length) * 10) / 10
            : 0;
          return { asignatura: asig.nombre, promedio: avg, fullMark: 10 };
        });
        setRadarData(asigPromedios);

        // Heatmap
        const heatmap = asigs.map(asig => {
          const temasAsig = temas.filter(t => String(t.asignaturaId) === String(asig.id));
          const temasAsigIds = temasAsig.map(t => t.id);
          const evalsAsig = evalsPeriodo.filter(e => temasAsigIds.includes(e.temaId));
          const areaPromedios = {};
          let totalAsig = 0;
          let countAsig = 0;
          for (const area of areasDB) {
            const evalsArea = evalsAsig.filter(e => String(e.areaEvaluacionId) === String(area.id));
            const evalIdsArea = evalsArea.map(e => e.id);
            const gradesArea = grades.filter(g => evalIdsArea.includes(g.evaluacionId));
            const values = gradesArea.filter(g => g.valor !== null).map(g => Number(g.valor));
            const avg = values.length > 0
              ? Math.round((values.reduce((s, v) => s + v, 0) / values.length) * 10) / 10
              : null;
            areaPromedios[String(area.id)] = avg;
            if (avg !== null) { totalAsig += avg; countAsig++; }
          }
          const promedioFila = countAsig > 0 ? Math.round((totalAsig / countAsig) * 10) / 10 : null;
          return { asignatura: asig.nombre, areas: areaPromedios, promedio: promedioFila };
        });
        setHeatmapData(heatmap);

        // Asistencia
        const periodo = periodosOptions.find(p => p.id === periodoId);
        if (periodo?.fechaInicio && periodo?.fechaFin) {
          try {
            const records = await getAttendanceHistory(activeGroupId, {
              startDate: periodo.fechaInicio, endDate: periodo.fechaFin,
            });
            const total = records.length;
            if (total > 0) {
              const presentes = records.filter(r => r.estado === 'presente').length;
              const faltas = records.filter(r => r.estado === 'ausente').length;
              const retardos = records.filter(r => r.estado === 'retardo').length;
              const justificados = records.filter(r => r.estado === 'justificado').length;
              setAttendance({ porcentaje: Math.round((presentes / total) * 100), faltas, retardos, justificados });
            } else { setAttendance(null); }
          } catch { setAttendance(null); }
        } else { setAttendance(null); }

        // Observaciones
        try {
          const obsRecord = await db.observacionesReporte
            .where('[grupoId+estudianteId+bimestre]')
            .equals([activeGroupId, '__grupo__', periodoId])
            .first();
          setObservaciones(obsRecord?.texto || '');
        } catch { setObservaciones(''); }
      } catch (error) {
        console.error('Error al cargar análisis:', error);
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    loadAll();
    return () => { cancelled = true; };
  }, [activeGroupId, periodoId, periodosOptions]);

  // ─── Save observations ──────────────────────────────────────────────────────
  const handleSaveObs = useCallback(async () => {
    if (!activeGroupId || !periodoId) return;
    setSavingObs(true);
    try {
      const existing = await db.observacionesReporte
        .where('[grupoId+estudianteId+bimestre]')
        .equals([activeGroupId, '__grupo__', periodoId])
        .first();
      if (existing) {
        await db.observacionesReporte.update(existing.id, { texto: obsText, updatedAt: new Date().toISOString() });
      } else {
        await db.observacionesReporte.add({ grupoId: activeGroupId, estudianteId: '__grupo__', bimestre: periodoId, texto: obsText, updatedAt: new Date().toISOString() });
      }
      setObservaciones(obsText);
      setShowObsEditor(false);
      setToast({ message: 'Observaciones guardadas', variant: 'success' });
    } catch {
      setToast({ message: 'Error al guardar observaciones', variant: 'error' });
    } finally { setSavingObs(false); }
  }, [activeGroupId, periodoId, obsText]);

  // ─── Derived ────────────────────────────────────────────────────────────────
  const promedioColor = useMemo(() => {
    if (promedioGeneral === null) return 'neutro';
    return getColorForValue(promedioGeneral, umbrales);
  }, [promedioGeneral, umbrales]);

  const promedioMeta = useMemo(() => {
    switch (promedioColor) {
      case 'verde': return { emoji: Smiley, msg: 'El grupo va muy bien este periodo' };
      case 'amarillo': return { emoji: SmileyMeh, msg: 'Hay áreas que mejorar, pero van avanzando' };
      case 'rojo': return { emoji: SmileySad, msg: 'El grupo necesita refuerzo en este periodo' };
      default: return { emoji: ChartBar, msg: 'Registra calificaciones para ver el promedio' };
    }
  }, [promedioColor]);

  const colorClass = (value) => {
    const c = getColorForValue(value, umbrales);
    if (c === 'verde') return styles.cellVerde;
    if (c === 'amarillo') return styles.cellAmarillo;
    if (c === 'rojo') return styles.cellRojo;
    return styles.cellNeutro;
  };

  // ─── No group ──────────────────────────────────────────────────────────────
  if (!activeGroupId) {
    return (
      <div className={styles.screen}>
        <EmptyState icon={ChartBar} title="Sin grupo seleccionado" message="Selecciona un grupo para ver el análisis." />
      </div>
    );
  }

  return (
    <div className={styles.screen}>
      {/* ─── Header ───────────────────────────────────────────────────────── */}
      <header className={styles.header}>
        <h1 className={styles.title}>Análisis del Grupo</h1>
        {group && <p className={styles.subtitle}>{group.nombre} — {group.grado}</p>}
      </header>

      {/* ─── Periodo pills ────────────────────────────────────────────────── */}
      {periodosOptions.length > 0 && (
        <div className={styles.periodoPills} role="group" aria-label="Seleccionar periodo">
          {periodosOptions.map(p => (
            <button
              key={p.id}
              type="button"
              className={`${styles.periodoPill} ${periodoId === p.id ? styles.periodoPillActive : ''}`}
              onClick={() => setPeriodoId(p.id)}
              disabled={loading}
              aria-pressed={periodoId === p.id}
            >
              {p.nombre}
            </button>
          ))}
        </div>
      )}

      {loading && <LoadingSpinner label="Cargando análisis..." />}

      {!loading && !periodoId && (
        <EmptyState icon={ChartBar} title="Selecciona un periodo" message="Elige un periodo para ver cómo va tu grupo." />
      )}

      {!loading && periodoId && totalEvals === 0 && (
        <EmptyState
          icon={ChartBar}
          title="Sin evaluaciones en este periodo"
          message="Agrega actividades y registra calificaciones para ver el análisis aquí."
          action={
            <button type="button" className={styles.ctaBtn} onClick={() => navigate('/calificaciones')}>
              Ir a Calificaciones <ArrowRight size={16} weight="bold" />
            </button>
          }
        />
      )}

      {!loading && periodoId && totalEvals > 0 && (
        <div className={styles.content}>

          {/* ─── Top row: Promedio + Asistencia ─────────────────────────────── */}
          <div className={styles.topRow}>
            {/* Promedio */}
            <section className={styles.promedioCard} data-color={promedioColor}>
              {(() => { const Icon = promedioMeta.emoji; return <Icon size={36} weight="regular" className={styles.promedioIcon} />; })()}
              <span className={styles.promedioValue}>
                {promedioGeneral !== null ? promedioGeneral.toFixed(1) : '—'}
              </span>
              <span className={styles.promedioLabel}>Promedio General</span>
              <span className={styles.promedioMsg}>{promedioMeta.msg}</span>
            </section>

            {/* Asistencia */}
            {attendance ? (
              <section className={styles.attendanceSection}>
                <div className={styles.attendanceHeader}>
                  <CalendarCheck size={20} weight="regular" />
                  <h2 className={styles.attendanceTitle}>Asistencia</h2>
                </div>
                <div className={styles.attendanceGrid}>
                  <div className={`${styles.attendanceCard} ${styles.attendanceCardMain}`}>
                    <span className={styles.attendanceValue}>{attendance.porcentaje}%</span>
                    <span className={styles.attendanceLabel}>Asistencia</span>
                  </div>
                  <div className={styles.attendanceCard}>
                    <span className={styles.attendanceValue}>{attendance.faltas}</span>
                    <span className={styles.attendanceLabel}>Faltas</span>
                  </div>
                  <div className={styles.attendanceCard}>
                    <span className={styles.attendanceValue}>{attendance.retardos}</span>
                    <span className={styles.attendanceLabel}>Retardos</span>
                  </div>
                  {attendance.justificados > 0 && (
                    <div className={styles.attendanceCard}>
                      <span className={styles.attendanceValue}>{attendance.justificados}</span>
                      <span className={styles.attendanceLabel}>Justificados</span>
                    </div>
                  )}
                </div>
              </section>
            ) : (
              <section className={styles.attendanceSection}>
                <div className={styles.attendanceHeader}>
                  <CalendarCheck size={20} weight="regular" />
                  <h2 className={styles.attendanceTitle}>Asistencia</h2>
                </div>
                <p className={styles.attendanceEmpty}>Sin registros de asistencia en este periodo.</p>
              </section>
            )}
          </div>

          {/* ─── Radar Chart ─────────────────────────────────────────────────── */}
          {radarData.length > 0 && (
            <section className={styles.section}>
              <h2 className={styles.sectionTitle}>Promedio por Asignatura</h2>
              <p className={styles.sectionHint}>Entre más amplia el área, mejor va esa asignatura (máximo 10).</p>
              <div className={styles.chartContainer}>
                <ResponsiveContainer width="100%" height={300}>
                  <RadarChart data={radarData} outerRadius="70%">
                    <PolarGrid stroke="#E2E8F0" />
                    <PolarAngleAxis dataKey="asignatura" tick={{ fontSize: 11, fill: '#1A2332' }} />
                    <PolarRadiusAxis domain={[0, 10]} tick={{ fontSize: 10 }} axisLine={false} />
                    <Tooltip formatter={(value) => [`${value}`, 'Promedio']} contentStyle={{ borderRadius: 12, fontSize: 13, border: '1px solid #E2E8F0' }} />
                    <Radar name="Promedio" dataKey="promedio" stroke="#1B3A5C" fill="#1B3A5C" fillOpacity={0.2} strokeWidth={2} dot={{ r: 3, fill: '#1B3A5C' }} />
                  </RadarChart>
                </ResponsiveContainer>
              </div>
            </section>
          )}

          {/* ─── Heatmap ─────────────────────────────────────────────────────── */}
          {heatmapData.length > 0 && areas.length > 0 && (
            <section className={styles.section}>
              <h2 className={styles.sectionTitle}>Desglose por Área de Evaluación</h2>
              <p className={styles.sectionHint}>Promedio del grupo en cada asignatura × área. El color indica el nivel según los umbrales configurados.</p>
              <div className={styles.heatmapWrapper}>
                <table className={styles.heatmapTable}>
                  <thead>
                    <tr>
                      <th className={styles.heatmapCorner}>Asignatura</th>
                      {areas.map(area => (
                        <th key={area.id} className={styles.heatmapColHeader}>{area.nombre}</th>
                      ))}
                      <th className={styles.heatmapColHeader}>Prom.</th>
                    </tr>
                  </thead>
                  <tbody>
                    {heatmapData.map(row => (
                      <tr key={row.asignatura}>
                        <td className={styles.heatmapRowHeader}>{row.asignatura}</td>
                        {areas.map(area => {
                          const val = row.areas[String(area.id)];
                          return (
                            <td key={area.id} className={`${styles.heatmapCell} ${colorClass(val)}`}>
                              {val !== null ? val.toFixed(1) : '—'}
                            </td>
                          );
                        })}
                        <td className={`${styles.heatmapCell} ${colorClass(row.promedio)} ${styles.heatmapCellBold}`}>
                          {row.promedio !== null ? row.promedio.toFixed(1) : '—'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          )}

          {/* ─── Observaciones ────────────────────────────────────────────────── */}
          <section className={styles.section}>
            <div className={styles.obsSectionHeader}>
              <h2 className={styles.sectionTitle}>Observaciones del Periodo</h2>
              {!showObsEditor && (
                <button type="button" className={styles.obsAddBtn} onClick={() => { setObsText(observaciones); setShowObsEditor(true); }}>
                  <PlusCircle size={18} weight="bold" />
                  {observaciones ? 'Editar' : 'Agregar'}
                </button>
              )}
            </div>

            {!showObsEditor && observaciones && <p className={styles.obsText}>{observaciones}</p>}
            {!showObsEditor && !observaciones && <p className={styles.obsEmpty}>Sin observaciones para este periodo. Agrega notas sobre el avance del grupo.</p>}

            {showObsEditor && (
              <div className={styles.obsEditor}>
                <textarea
                  className={styles.obsTextarea}
                  value={obsText}
                  onChange={(e) => setObsText(e.target.value)}
                  placeholder="Ej: El grupo mejoró en matemáticas. Necesitan refuerzo en lectura comprensiva..."
                  rows={4}
                  maxLength={1000}
                  autoFocus
                />
                <div className={styles.obsActions}>
                  <button type="button" className={styles.obsCancelBtn} onClick={() => setShowObsEditor(false)} disabled={savingObs}>
                    <X size={16} /> Cancelar
                  </button>
                  <button type="button" className={styles.obsSaveBtn} onClick={handleSaveObs} disabled={savingObs}>
                    <FloppyDisk size={16} /> {savingObs ? 'Guardando...' : 'Guardar'}
                  </button>
                </div>
              </div>
            )}
          </section>
        </div>
      )}

      {toast && <Toast message={toast.message} variant={toast.variant} onDismiss={() => setToast(null)} />}
    </div>
  );
}
