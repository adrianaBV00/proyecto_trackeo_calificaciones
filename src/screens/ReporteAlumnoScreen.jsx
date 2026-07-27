import { useState, useEffect, useMemo, useCallback } from 'react';
import {
  Radar, RadarChart, PolarGrid, PolarAngleAxis, PolarRadiusAxis,
  ResponsiveContainer, Tooltip,
} from 'recharts';
import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import {
  Student, FilePdf, CalendarCheck, Lightbulb, ChartBar, ArrowRight,
  PlusCircle, FloppyDisk, X, NotePencil,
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
import styles from './ReporteAlumnoScreen.module.css';

/**
 * Genera recomendaciones automáticas basadas en el rendimiento del alumno.
 */
function generarRecomendaciones(promedioGeneral, radarData, attendance, umbrales) {
  const recs = [];

  if (promedioGeneral === null) {
    recs.push({ tipo: 'info', texto: 'Aún no hay calificaciones registradas para generar recomendaciones.' });
    return recs;
  }

  // Promedio general
  if (promedioGeneral >= umbrales.verde) {
    recs.push({ tipo: 'exito', texto: `Excelente desempeño general (${promedioGeneral.toFixed(1)}). Mantener el nivel y proponer retos adicionales para evitar el estancamiento.` });
  } else if (promedioGeneral >= umbrales.amarillo) {
    recs.push({ tipo: 'alerta', texto: `Promedio en desarrollo (${promedioGeneral.toFixed(1)}). Se recomienda reforzar las asignaturas con menor promedio y dar seguimiento cercano.` });
  } else {
    recs.push({ tipo: 'peligro', texto: `Promedio bajo (${promedioGeneral.toFixed(1)}). Se requiere plan de apoyo individual, comunicación con padres de familia y estrategias diferenciadas.` });
  }

  // Asignaturas débiles
  const debiles = radarData.filter(d => d.promedio > 0 && d.promedio < umbrales.amarillo);
  if (debiles.length > 0) {
    const nombres = debiles.map(d => d.asignatura).join(', ');
    recs.push({ tipo: 'peligro', texto: `Requiere apoyo en: ${nombres}. Considerar actividades de refuerzo, trabajo en equipo con compañeros de mayor dominio, o tutoría personalizada.` });
  }

  // Asignaturas fuertes
  const fuertes = radarData.filter(d => d.promedio >= umbrales.verde);
  if (fuertes.length > 0) {
    const nombres = fuertes.map(d => d.asignatura).join(', ');
    recs.push({ tipo: 'exito', texto: `Destaca en: ${nombres}. Puede fungir como tutor par para apoyar a compañeros que lo necesiten.` });
  }

  // Asistencia
  if (attendance) {
    if (attendance.porcentaje < 80) {
      recs.push({ tipo: 'peligro', texto: `Asistencia baja (${attendance.porcentaje}%). Las inasistencias afectan directamente el aprendizaje. Se recomienda citar a padres de familia.` });
    } else if (attendance.porcentaje < 90) {
      recs.push({ tipo: 'alerta', texto: `Asistencia mejorable (${attendance.porcentaje}%). Monitorear las causas de las faltas y hacer seguimiento.` });
    }
    if (attendance.retardos > 5) {
      recs.push({ tipo: 'alerta', texto: `${attendance.retardos} retardos en el periodo. Hablar con el alumno sobre la importancia de la puntualidad.` });
    }
  }

  return recs;
}

/**
 * Pantalla de Reporte por Alumno.
 * Similar a Análisis del Grupo pero filtra por un alumno individual.
 * Incluye recomendaciones automáticas y exportación a PDF.
 */
export default function ReporteAlumnoScreen() {
  const { activeGroupId } = useAppContext();
  const { group, students } = useGroupContext();
  const navigate = useNavigate();

  const [periodoId, setPeriodoId] = useState('');
  const [periodosOptions, setPeriodosOptions] = useState([]);
  const [studentId, setStudentId] = useState('');
  const [loading, setLoading] = useState(false);
  const [umbrales, setUmbrales] = useState({ verde: 8, amarillo: 6 });
  const [toast, setToast] = useState(null);

  // Observaciones del maestro (por alumno + periodo)
  const [observaciones, setObservaciones] = useState('');
  const [showObsEditor, setShowObsEditor] = useState(false);
  const [obsText, setObsText] = useState('');
  const [savingObs, setSavingObs] = useState(false);

  // Data
  const [asignaturas, setAsignaturas] = useState([]);
  const [areas, setAreas] = useState([]);
  const [radarData, setRadarData] = useState([]);
  const [promedioGeneral, setPromedioGeneral] = useState(null);
  const [heatmapData, setHeatmapData] = useState([]);
  const [attendance, setAttendance] = useState(null);

  const selectedStudent = useMemo(
    () => students.find(s => s.id === studentId) || null,
    [students, studentId]
  );

  // Load periodos
  useEffect(() => {
    async function load() {
      try {
        const periodos = await getPeriodosGlobales();
        setPeriodosOptions(periodos.map(p => ({ id: String(p.id), nombre: p.nombre, fechaInicio: p.fechaInicio, fechaFin: p.fechaFin })));
        if (periodos.length > 0) {
          const hoy = new Date().toISOString().split('T')[0];
          const activo = periodos.find(p => hoy >= p.fechaInicio && hoy <= p.fechaFin);
          setPeriodoId(String((activo || periodos[0]).id));
        }
      } catch { setPeriodosOptions([]); }
    }
    load();
  }, []);

  useEffect(() => { getUmbralesColor().then(setUmbrales).catch(() => {}); }, []);

  // Load data when student + periodo change
  useEffect(() => {
    if (!activeGroupId || !periodoId || !studentId) {
      setRadarData([]); setPromedioGeneral(null);
      setHeatmapData([]); setAttendance(null);
      return;
    }
    let cancelled = false;

    async function loadAll() {
      setLoading(true);
      try {
        const [asigs, areasDB, temas, allEvals, allGrades] = await Promise.all([
          db.asignaturas.toArray(),
          db.areasEvaluacion.toArray(),
          db.temas.where('grupoId').equals(activeGroupId).toArray(),
          db.evaluaciones.toArray(),
          db.calificaciones.where('estudianteId').equals(studentId).toArray(),
        ]);
        if (cancelled) return;
        setAsignaturas(asigs);
        setAreas(areasDB);

        const temaIds = temas.map(t => t.id);
        const evalsPeriodo = allEvals.filter(
          e => temaIds.includes(e.temaId) && (e.periodoId === periodoId || String(e.periodoId) === periodoId)
        );
        const evalIds = evalsPeriodo.map(e => e.id);
        const grades = allGrades.filter(g => evalIds.includes(g.evaluacionId));

        // Promedio general
        const values = grades.filter(g => g.valor !== null).map(g => Number(g.valor));
        setPromedioGeneral(values.length > 0 ? Math.round((values.reduce((s, v) => s + v, 0) / values.length) * 10) / 10 : null);

        // Radar
        const radar = asigs.map(asig => {
          const temasAsig = temas.filter(t => String(t.asignaturaId) === String(asig.id));
          const evalsAsig = evalsPeriodo.filter(e => temasAsig.some(t => t.id === e.temaId));
          const gradesAsig = grades.filter(g => evalsAsig.some(ev => ev.id === g.evaluacionId));
          const vals = gradesAsig.filter(g => g.valor !== null).map(g => Number(g.valor));
          return { asignatura: asig.nombre, promedio: vals.length > 0 ? Math.round((vals.reduce((s, v) => s + v, 0) / vals.length) * 10) / 10 : 0, fullMark: 10 };
        });
        setRadarData(radar);

        // Heatmap
        const heatmap = asigs.map(asig => {
          const temasAsig = temas.filter(t => String(t.asignaturaId) === String(asig.id));
          const evalsAsig = evalsPeriodo.filter(e => temasAsig.some(t => t.id === e.temaId));
          const areaPromedios = {};
          let total = 0, count = 0;
          for (const area of areasDB) {
            const evalsArea = evalsAsig.filter(e => String(e.areaEvaluacionId) === String(area.id));
            const gradesArea = grades.filter(g => evalsArea.some(ev => ev.id === g.evaluacionId));
            const vals = gradesArea.filter(g => g.valor !== null).map(g => Number(g.valor));
            const avg = vals.length > 0 ? Math.round((vals.reduce((s, v) => s + v, 0) / vals.length) * 10) / 10 : null;
            areaPromedios[String(area.id)] = avg;
            if (avg !== null) { total += avg; count++; }
          }
          return { asignatura: asig.nombre, areas: areaPromedios, promedio: count > 0 ? Math.round((total / count) * 10) / 10 : null };
        });
        setHeatmapData(heatmap);

        // Attendance
        const periodo = periodosOptions.find(p => p.id === periodoId);
        if (periodo?.fechaInicio && periodo?.fechaFin) {
          const records = await db.asistencias
            .where('[estudianteId+fecha]')
            .between([studentId, periodo.fechaInicio], [studentId, periodo.fechaFin], true, true)
            .toArray();
          if (records.length > 0) {
            const presentes = records.filter(r => r.estado === 'presente').length;
            setAttendance({
              porcentaje: Math.round((presentes / records.length) * 100),
              faltas: records.filter(r => r.estado === 'ausente').length,
              retardos: records.filter(r => r.estado === 'retardo').length,
              justificados: records.filter(r => r.estado === 'justificado').length,
            });
          } else { setAttendance(null); }
        } else { setAttendance(null); }

        // Load teacher observations for this student + period
        try {
          const obsRecord = await db.observacionesReporte
            .where('[grupoId+estudianteId+bimestre]')
            .equals([activeGroupId, studentId, periodoId])
            .first();
          if (!cancelled) setObservaciones(obsRecord?.texto || '');
        } catch { if (!cancelled) setObservaciones(''); }
      } catch (err) {
        console.error('Error cargando reporte alumno:', err);
      } finally { if (!cancelled) setLoading(false); }
    }
    loadAll();
    return () => { cancelled = true; };
  }, [activeGroupId, periodoId, studentId, periodosOptions]);

  // Recommendations
  const recomendaciones = useMemo(
    () => generarRecomendaciones(promedioGeneral, radarData, attendance, umbrales),
    [promedioGeneral, radarData, attendance, umbrales]
  );

  // Color helper
  const colorClass = (value) => {
    const c = getColorForValue(value, umbrales);
    if (c === 'verde') return styles.cellVerde;
    if (c === 'amarillo') return styles.cellAmarillo;
    if (c === 'rojo') return styles.cellRojo;
    return styles.cellNeutro;
  };

  const promedioColor = useMemo(() => promedioGeneral !== null ? getColorForValue(promedioGeneral, umbrales) : 'neutro', [promedioGeneral, umbrales]);

  // ─── PDF Export ─────────────────────────────────────────────────────────────
  const handleExportPDF = useCallback(() => {
    if (!selectedStudent) return;
    const doc = new jsPDF();
    const periodoNombre = periodosOptions.find(p => p.id === periodoId)?.nombre || '';

    // Header
    doc.setFontSize(18);
    doc.setFont(undefined, 'bold');
    doc.text('Reporte Individual del Alumno', 14, 20);
    doc.setFontSize(12);
    doc.setFont(undefined, 'normal');
    doc.text(`Alumno: ${selectedStudent.nombreCompleto}`, 14, 30);
    doc.text(`Grupo: ${group?.nombre || ''} — ${group?.grado || ''}`, 14, 37);
    doc.text(`Periodo: ${periodoNombre}`, 14, 44);
    doc.text(`Promedio General: ${promedioGeneral !== null ? promedioGeneral.toFixed(1) : 'Sin datos'}`, 14, 51);

    // Asignaturas table
    if (radarData.length > 0) {
      doc.setFontSize(14);
      doc.setFont(undefined, 'bold');
      doc.text('Promedio por Asignatura', 14, 63);
      autoTable(doc, {
        startY: 67,
        head: [['Asignatura', 'Promedio']],
        body: radarData.map(r => [r.asignatura, r.promedio > 0 ? r.promedio.toFixed(1) : '—']),
        styles: { fontSize: 10, font: 'helvetica' },
        headStyles: { fillColor: [27, 58, 92] },
      });
    }

    // Heatmap table
    if (heatmapData.length > 0 && areas.length > 0) {
      const prevY = doc.lastAutoTable?.finalY || 80;
      doc.setFontSize(14);
      doc.setFont(undefined, 'bold');
      doc.text('Desglose por Área', 14, prevY + 12);
      autoTable(doc, {
        startY: prevY + 16,
        head: [['Asignatura', ...areas.map(a => a.nombre), 'Prom.']],
        body: heatmapData.map(row => [
          row.asignatura,
          ...areas.map(a => row.areas[String(a.id)] !== null ? row.areas[String(a.id)].toFixed(1) : '—'),
          row.promedio !== null ? row.promedio.toFixed(1) : '—',
        ]),
        styles: { fontSize: 9, font: 'helvetica' },
        headStyles: { fillColor: [27, 58, 92] },
      });
    }

    // Attendance
    if (attendance) {
      const prevY = doc.lastAutoTable?.finalY || 120;
      doc.setFontSize(14);
      doc.setFont(undefined, 'bold');
      doc.text('Asistencia', 14, prevY + 12);
      doc.setFontSize(11);
      doc.setFont(undefined, 'normal');
      doc.text(`Asistencia: ${attendance.porcentaje}% | Faltas: ${attendance.faltas} | Retardos: ${attendance.retardos} | Justificados: ${attendance.justificados}`, 14, prevY + 20);
    }

    // Recommendations
    if (recomendaciones.length > 0) {
      const prevY = (doc.lastAutoTable?.finalY || 140) + (attendance ? 28 : 0);
      doc.setFontSize(14);
      doc.setFont(undefined, 'bold');
      doc.text('Recomendaciones', 14, prevY + 12);
      doc.setFontSize(10);
      doc.setFont(undefined, 'normal');
      let y = prevY + 20;
      for (const rec of recomendaciones) {
        if (y > 270) { doc.addPage(); y = 20; }
        const lines = doc.splitTextToSize(`• ${rec.texto}`, 180);
        doc.text(lines, 14, y);
        y += lines.length * 5 + 4;
      }

      // Teacher observations
      if (observaciones) {
        y += 10;
        if (y > 250) { doc.addPage(); y = 20; }
        doc.setFontSize(14);
        doc.setFont(undefined, 'bold');
        doc.text('Observaciones del Maestro', 14, y);
        y += 8;
        doc.setFontSize(10);
        doc.setFont(undefined, 'normal');
        const obsLines = doc.splitTextToSize(observaciones, 180);
        doc.text(obsLines, 14, y);
      }
    }

    // Footer
    const pageCount = doc.getNumberOfPages();
    for (let i = 1; i <= pageCount; i++) {
      doc.setPage(i);
      doc.setFontSize(9);
      doc.setTextColor(150);
      doc.text(`Generado: ${new Date().toLocaleDateString('es-MX')} — Página ${i}/${pageCount}`, 14, 290);
    }

    doc.save(`Reporte_${selectedStudent.nombreCompleto.replace(/\s+/g, '_')}_${periodoNombre}.pdf`);
    setToast({ message: 'PDF generado exitosamente', variant: 'success' });
  }, [selectedStudent, group, periodoId, periodosOptions, promedioGeneral, radarData, heatmapData, areas, attendance, recomendaciones, observaciones]);

  // ─── Save teacher observations ──────────────────────────────────────────────
  const handleSaveObs = useCallback(async () => {
    if (!activeGroupId || !studentId || !periodoId) return;
    setSavingObs(true);
    try {
      const existing = await db.observacionesReporte
        .where('[grupoId+estudianteId+bimestre]')
        .equals([activeGroupId, studentId, periodoId])
        .first();
      if (existing) {
        await db.observacionesReporte.update(existing.id, { texto: obsText, updatedAt: new Date().toISOString() });
      } else {
        await db.observacionesReporte.add({ grupoId: activeGroupId, estudianteId: studentId, bimestre: periodoId, texto: obsText, updatedAt: new Date().toISOString() });
      }
      setObservaciones(obsText);
      setShowObsEditor(false);
      setToast({ message: 'Observaciones guardadas', variant: 'success' });
    } catch {
      setToast({ message: 'Error al guardar', variant: 'error' });
    } finally { setSavingObs(false); }
  }, [activeGroupId, studentId, periodoId, obsText]);

  // ─── No group ──────────────────────────────────────────────────────────────
  if (!activeGroupId) {
    return (
      <div className={styles.screen}>
        <EmptyState icon={Student} title="Sin grupo seleccionado" message="Selecciona un grupo para generar reportes individuales." />
      </div>
    );
  }

  return (
    <div className={styles.screen}>
      <header className={styles.header}>
        <h1 className={styles.title}>Reporte Individual</h1>
        {group && <p className={styles.subtitle}>{group.nombre} — {group.grado}</p>}
      </header>

      {/* Filters */}
      <div className={styles.filters}>
        <div className={styles.filterGroup}>
          <label className={styles.filterLabel} htmlFor="reporte-alumno">Alumno</label>
          <select id="reporte-alumno" className={styles.select} value={studentId} onChange={(e) => setStudentId(e.target.value)} disabled={loading}>
            <option value="">Seleccionar alumno...</option>
            {students.map(s => (
              <option key={s.id} value={s.id}>{s.numeroDeLista}. {s.nombreCompleto}</option>
            ))}
          </select>
        </div>
        <div className={styles.filterGroup}>
          <label className={styles.filterLabel} htmlFor="reporte-periodo">Periodo</label>
          <select id="reporte-periodo" className={styles.select} value={periodoId} onChange={(e) => setPeriodoId(e.target.value)} disabled={loading}>
            <option value="">Seleccionar periodo</option>
            {periodosOptions.map(p => (
              <option key={p.id} value={p.id}>{p.nombre}</option>
            ))}
          </select>
        </div>
        {selectedStudent && promedioGeneral !== null && (
          <button type="button" className={styles.pdfBtn} onClick={handleExportPDF}>
            <FilePdf size={20} weight="regular" /> Exportar PDF
          </button>
        )}
      </div>

      {loading && <LoadingSpinner label="Cargando reporte..." />}

      {!loading && !studentId && (
        <EmptyState icon={Student} title="Selecciona un alumno" message="Elige un alumno de la lista para ver su reporte individual." />
      )}

      {!loading && studentId && promedioGeneral === null && (
        <EmptyState icon={ChartBar} title="Sin datos" message="No hay calificaciones registradas para este alumno en el periodo seleccionado." action={
          <button type="button" className={styles.ctaBtn} onClick={() => navigate('/calificaciones')}>Ir a Calificaciones <ArrowRight size={16} weight="bold" /></button>
        } />
      )}

      {!loading && studentId && promedioGeneral !== null && (
        <div className={styles.content}>
          {/* Student header */}
          <div className={styles.studentHeader}>
            <div className={styles.studentAvatar}>{selectedStudent?.nombreCompleto?.charAt(0) || '?'}</div>
            <div className={styles.studentInfo}>
              <h2 className={styles.studentName}>{selectedStudent?.nombreCompleto}</h2>
              <span className={styles.studentMeta}>No. Lista: {selectedStudent?.numeroDeLista}</span>
            </div>
            <div className={`${styles.promedioBadge} ${styles[`badge_${promedioColor}`]}`}>
              {promedioGeneral.toFixed(1)}
            </div>
          </div>

          {/* Radar */}
          {radarData.length > 0 && (
            <section className={styles.section}>
              <h2 className={styles.sectionTitle}>Promedio por Asignatura</h2>
              <div className={styles.chartContainer}>
                <ResponsiveContainer width="100%" height={280}>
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

          {/* Attendance */}
          {attendance && (
            <section className={styles.section}>
              <div className={styles.sectionHeader}><CalendarCheck size={20} /> <h2 className={styles.sectionTitle}>Asistencia</h2></div>
              <div className={styles.attendanceGrid}>
                <div className={`${styles.attCard} ${styles.attCardMain}`}><span className={styles.attValue}>{attendance.porcentaje}%</span><span className={styles.attLabel}>Asistencia</span></div>
                <div className={styles.attCard}><span className={styles.attValue}>{attendance.faltas}</span><span className={styles.attLabel}>Faltas</span></div>
                <div className={styles.attCard}><span className={styles.attValue}>{attendance.retardos}</span><span className={styles.attLabel}>Retardos</span></div>
                {attendance.justificados > 0 && <div className={styles.attCard}><span className={styles.attValue}>{attendance.justificados}</span><span className={styles.attLabel}>Justificados</span></div>}
              </div>
            </section>
          )}

          {/* Heatmap */}
          {heatmapData.length > 0 && areas.length > 0 && (
            <section className={styles.section}>
              <h2 className={styles.sectionTitle}>Desglose por Área</h2>
              <div className={styles.heatmapWrapper}>
                <table className={styles.heatmapTable}>
                  <thead>
                    <tr>
                      <th className={styles.heatmapCorner}>Asignatura</th>
                      {areas.map(a => <th key={a.id} className={styles.heatmapColHeader}>{a.nombre}</th>)}
                      <th className={styles.heatmapColHeader}>Prom.</th>
                    </tr>
                  </thead>
                  <tbody>
                    {heatmapData.map(row => (
                      <tr key={row.asignatura}>
                        <td className={styles.heatmapRowHeader}>{row.asignatura}</td>
                        {areas.map(a => {
                          const val = row.areas[String(a.id)];
                          return <td key={a.id} className={`${styles.heatmapCell} ${colorClass(val)}`}>{val !== null ? val.toFixed(1) : '—'}</td>;
                        })}
                        <td className={`${styles.heatmapCell} ${colorClass(row.promedio)} ${styles.cellBold}`}>{row.promedio !== null ? row.promedio.toFixed(1) : '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          )}

          {/* Recommendations */}
          {recomendaciones.length > 0 && (
            <section className={styles.section}>
              <div className={styles.sectionHeader}><Lightbulb size={20} weight="regular" /> <h2 className={styles.sectionTitle}>Recomendaciones</h2></div>
              <ul className={styles.recList}>
                {recomendaciones.map((rec, i) => (
                  <li key={i} className={`${styles.recItem} ${styles[`rec_${rec.tipo}`]}`}>
                    {rec.texto}
                  </li>
                ))}
              </ul>
            </section>
          )}

          {/* Teacher observations */}
          <section className={styles.section}>
            <div className={styles.obsSectionHeader}>
              <div className={styles.sectionHeader}>
                <NotePencil size={20} weight="regular" />
                <h2 className={styles.sectionTitle}>Observaciones del Maestro</h2>
              </div>
              {!showObsEditor && (
                <button type="button" className={styles.obsAddBtn} onClick={() => { setObsText(observaciones); setShowObsEditor(true); }}>
                  <PlusCircle size={18} weight="bold" />
                  {observaciones ? 'Editar' : 'Agregar'}
                </button>
              )}
            </div>

            {!showObsEditor && observaciones && <p className={styles.obsText}>{observaciones}</p>}
            {!showObsEditor && !observaciones && <p className={styles.obsEmpty}>Sin observaciones. Agrega notas personalizadas sobre el alumno.</p>}

            {showObsEditor && (
              <div className={styles.obsEditor}>
                <textarea
                  className={styles.obsTextarea}
                  value={obsText}
                  onChange={(e) => setObsText(e.target.value)}
                  placeholder="Ej: Necesita apoyo en lectura. Los padres están informados. Se recomienda tutoría los martes..."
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
