import { useState, useEffect, useMemo } from 'react';
import { Student, ChartBar } from '@phosphor-icons/react';
import { useAppContext } from '../context/AppContext.jsx';
import { useGroupContext } from '../context/GroupContext.jsx';
import { EmptyState, LoadingSpinner } from '../components/common';
import {
  getUmbralesColor,
  getColorForValue,
} from '../services/calificacionesSpreadsheetService.js';
import { getPeriodosGlobales } from '../services/periodosGlobalesService.js';
import { db } from '../data/db.js';
import styles from './BoletaScreen.module.css';

/**
 * Pantalla de Boleta — resumen compacto de calificaciones de un alumno.
 * Filtros: grupo, periodo, alumno.
 * Muestra promedio general, % asistencia, badge de umbral, y lista de asignaturas con promedio.
 */
export default function BoletaScreen() {
  const { activeGroupId } = useAppContext();
  const { group, students } = useGroupContext();

  const [periodoId, setPeriodoId] = useState('');
  const [periodosOptions, setPeriodosOptions] = useState([]);
  const [studentId, setStudentId] = useState('');
  const [loading, setLoading] = useState(false);
  const [umbrales, setUmbrales] = useState({ verde: 8, amarillo: 6 });

  // Data
  const [promedioGeneral, setPromedioGeneral] = useState(null);
  const [asistenciaPct, setAsistenciaPct] = useState(null);
  const [asignaturasData, setAsignaturasData] = useState([]); // [{nombre, promedio}]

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

  // Load data
  useEffect(() => {
    if (!activeGroupId || !periodoId || !studentId) {
      setPromedioGeneral(null); setAsistenciaPct(null); setAsignaturasData([]);
      return;
    }
    let cancelled = false;

    async function loadData() {
      setLoading(true);
      try {
        const [asigs, temas, allEvals, studentGrades] = await Promise.all([
          db.asignaturas.toArray(),
          db.temas.where('grupoId').equals(activeGroupId).toArray(),
          db.evaluaciones.toArray(),
          db.calificaciones.where('estudianteId').equals(studentId).toArray(),
        ]);
        if (cancelled) return;

        const temaIds = temas.map(t => t.id);
        const evalsPeriodo = allEvals.filter(
          e => temaIds.includes(e.temaId) && (e.periodoId === periodoId || String(e.periodoId) === periodoId)
        );
        const evalIds = evalsPeriodo.map(e => e.id);
        const grades = studentGrades.filter(g => evalIds.includes(g.evaluacionId));

        // Promedio general
        const values = grades.filter(g => g.valor !== null).map(g => Number(g.valor));
        setPromedioGeneral(values.length > 0
          ? Math.round((values.reduce((s, v) => s + v, 0) / values.length) * 10) / 10
          : null
        );

        // Promedios por asignatura
        const asigData = asigs.map(asig => {
          const temasAsig = temas.filter(t => String(t.asignaturaId) === String(asig.id));
          const evalsAsig = evalsPeriodo.filter(e => temasAsig.some(t => t.id === e.temaId));
          const gradesAsig = grades.filter(g => evalsAsig.some(ev => ev.id === g.evaluacionId));
          const vals = gradesAsig.filter(g => g.valor !== null).map(g => Number(g.valor));
          return {
            nombre: asig.nombre,
            promedio: vals.length > 0 ? Math.round((vals.reduce((s, v) => s + v, 0) / vals.length) * 10) / 10 : null,
          };
        });
        setAsignaturasData(asigData);

        // Asistencia
        const periodo = periodosOptions.find(p => p.id === periodoId);
        if (periodo?.fechaInicio && periodo?.fechaFin) {
          const records = await db.asistencias
            .where('[estudianteId+fecha]')
            .between([studentId, periodo.fechaInicio], [studentId, periodo.fechaFin], true, true)
            .toArray();
          if (records.length > 0) {
            const presentes = records.filter(r => r.estado === 'presente').length;
            setAsistenciaPct(Math.round((presentes / records.length) * 100));
          } else { setAsistenciaPct(null); }
        } else { setAsistenciaPct(null); }
      } catch (err) {
        console.error('Error cargando boleta:', err);
      } finally { if (!cancelled) setLoading(false); }
    }
    loadData();
    return () => { cancelled = true; };
  }, [activeGroupId, periodoId, studentId, periodosOptions]);

  const promedioColor = useMemo(
    () => promedioGeneral !== null ? getColorForValue(promedioGeneral, umbrales) : 'neutro',
    [promedioGeneral, umbrales]
  );

  // No group
  if (!activeGroupId) {
    return (
      <div className={styles.screen}>
        <EmptyState icon={Student} title="Sin grupo seleccionado" message="Selecciona un grupo para ver la boleta." />
      </div>
    );
  }

  return (
    <div className={styles.screen}>
      <header className={styles.header}>
        <h1 className={styles.title}>Boleta</h1>
        {group && <p className={styles.subtitle}>{group.nombre} — {group.grado}</p>}
      </header>

      {/* Filtros */}
      <div className={styles.filters}>
        <div className={styles.filterGroup}>
          <label className={styles.filterLabel} htmlFor="boleta-alumno">Alumno</label>
          <select id="boleta-alumno" className={styles.select} value={studentId} onChange={(e) => setStudentId(e.target.value)} disabled={loading}>
            <option value="">Seleccionar alumno...</option>
            {students.map(s => (
              <option key={s.id} value={s.id}>{s.numeroDeLista}. {s.nombreCompleto}</option>
            ))}
          </select>
        </div>
        <div className={styles.filterGroup}>
          <label className={styles.filterLabel} htmlFor="boleta-periodo">Periodo</label>
          <select id="boleta-periodo" className={styles.select} value={periodoId} onChange={(e) => setPeriodoId(e.target.value)} disabled={loading}>
            <option value="">Seleccionar periodo</option>
            {periodosOptions.map(p => (
              <option key={p.id} value={p.id}>{p.nombre}</option>
            ))}
          </select>
        </div>
      </div>

      {loading && <LoadingSpinner label="Cargando boleta..." />}

      {!loading && !studentId && (
        <EmptyState icon={Student} title="Selecciona un alumno" message="Elige un alumno para ver su boleta del periodo." />
      )}

      {!loading && studentId && promedioGeneral === null && (
        <EmptyState icon={ChartBar} title="Sin calificaciones" message="No hay calificaciones registradas para este alumno en el periodo seleccionado." />
      )}

      {!loading && studentId && promedioGeneral !== null && (
        <div className={styles.content}>
          {/* Header del alumno */}
          <div className={styles.boletaHeader}>
            <div className={styles.studentInfo}>
              <div className={styles.avatar}>{selectedStudent?.nombreCompleto?.charAt(0) || '?'}</div>
              <div>
                <h2 className={styles.studentName}>{selectedStudent?.nombreCompleto}</h2>
                <span className={styles.studentMeta}>No. Lista: {selectedStudent?.numeroDeLista}</span>
              </div>
            </div>
          </div>

          {/* Resumen superior */}
          <div className={styles.summaryRow}>
            <div className={`${styles.summaryCard} ${styles[`card_${promedioColor}`]}`}>
              <span className={styles.summaryValue}>{promedioGeneral.toFixed(1)}</span>
              <span className={styles.summaryLabel}>Promedio General</span>
            </div>
            {asistenciaPct !== null && (
              <div className={styles.summaryCard}>
                <span className={styles.summaryValue}>{asistenciaPct}%</span>
                <span className={styles.summaryLabel}>Asistencia</span>
              </div>
            )}
            <div className={`${styles.umbralBadge} ${styles[`umbral_${promedioColor}`]}`}>
              <span className={styles.umbralText}>
                {promedioColor === 'verde' ? 'Destacado' : promedioColor === 'amarillo' ? 'En desarrollo' : promedioColor === 'rojo' ? 'Requiere apoyo' : '—'}
              </span>
            </div>
          </div>

          {/* Lista de asignaturas */}
          <section className={styles.section}>
            <h2 className={styles.sectionTitle}>Calificaciones por Asignatura</h2>
            <ul className={styles.asigList}>
              {asignaturasData.map(asig => {
                const color = getColorForValue(asig.promedio, umbrales);
                return (
                  <li key={asig.nombre} className={styles.asigItem}>
                    <span className={styles.asigName}>{asig.nombre}</span>
                    <span className={`${styles.asigGrade} ${styles[`grade_${color}`]}`}>
                      {asig.promedio !== null ? asig.promedio.toFixed(1) : '—'}
                    </span>
                  </li>
                );
              })}
            </ul>
          </section>
        </div>
      )}
    </div>
  );
}
