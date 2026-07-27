import { useState, useEffect, useMemo } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { useAppContext } from '../context/AppContext.jsx';
import { db } from '../data/db.js';
import { getGroups } from '../services/index.js';
import { DOMAIN_THRESHOLDS } from '../data/constants.js';
import { PendientesPanel, GroupCard, QuickNav, QuickAccess, ContextualBanner, RiskAlertsBanner, MiDiaTimeline, LogrosWidget } from '../components/home';
import { useContextualSuggestions } from '../hooks/useContextualSuggestions.js';
import { useStudentAlerts } from '../hooks/useStudentAlerts.js';
import { useMiDia } from '../hooks/useMiDia.js';
import { useLogros } from '../hooks/useLogros.js';
import styles from './HomeScreen.module.css';

/**
 * Calcula el bimestre actual según el ciclo escolar mexicano.
 */
function getCurrentBimestre() {
  const month = new Date().getMonth() + 1;
  if (month >= 8 && month <= 9) return 1;
  if (month >= 10 && month <= 11) return 2;
  if (month === 12 || month === 1) return 3;
  if (month >= 2 && month <= 3) return 4;
  return 5;
}

/**
 * Calcula el progreso del ciclo escolar (agosto a julio).
 * @returns {number} Porcentaje de avance (0-100)
 */
function getCourseProgress() {
  const month = new Date().getMonth() + 1;
  const monthsInCycle = [8, 9, 10, 11, 12, 1, 2, 3, 4, 5, 6, 7];
  const currentIndex = monthsInCycle.indexOf(month);
  if (currentIndex === -1) return 100;
  return Math.round(((currentIndex + 1) / monthsInCycle.length) * 100);
}

/**
 * Pantalla de inicio - Punto de entrada principal de la aplicación.
 * Layout de dos columnas: Mis Grupos + Funcionalidades a la izquierda,
 * panel de pendientes/calendario/eventos a la derecha.
 */
export default function HomeScreen() {
  const { activeGroupId, setActiveGroupId } = useAppContext();
  const [groups, setGroups] = useState([]);
  const [loading, setLoading] = useState(true);
  const { suggestions: contextualSuggestions } = useContextualSuggestions(activeGroupId);
  const { alerts: studentAlerts, dismissAlert } = useStudentAlerts(activeGroupId);
  const { items: miDiaItems, pendientes: miDiaPendientes, loading: miDiaLoading } = useMiDia(activeGroupId);
  const { logros, rachaActual, visible: logrosVisible } = useLogros();

  useEffect(() => {
    let mounted = true;
    async function loadGroups() {
      try {
        const data = await getGroups();
        if (mounted) setGroups(data);
      } catch (err) {
        console.warn('Error al cargar grupos:', err);
      } finally {
        if (mounted) setLoading(false);
      }
    }
    loadGroups();
    return () => { mounted = false; };
  }, []);

  // Stable dependency for group IDs (avoids re-query when groups array ref changes)
  const groupIds = useMemo(() => groups.map(g => g.id).join(','), [groups]);

  // Memoize values that only depend on the current date
  const bimestre = useMemo(() => getCurrentBimestre(), []);
  const courseProgress = useMemo(() => getCourseProgress(), []);
  const today = useMemo(() => new Date().toISOString().split('T')[0], []);

  // Estadísticas de cada grupo — bulk query pattern (1 query per group instead of N×M)
  const groupStats = useLiveQuery(
    async () => {
      if (!groups || groups.length === 0) return [];

      const stats = [];
      for (const group of groups) {
        const students = await db.estudiantes
          .where('grupoId')
          .equals(group.id)
          .and(s => s.activo === true)
          .toArray();

        const topics = await db.temas
          .where('grupoId')
          .equals(group.id)
          .toArray();

        if (students.length === 0 || topics.length === 0) {
          stats.push({
            id: group.id,
            nombre: group.nombre,
            grado: group.grado,
            alumnos: students.length,
            temas: topics.length,
            promedio: null,
            destacado: 0,
            enDesarrollo: 0,
            requiereApoyo: 0,
          });
          continue;
        }

        // Bulk: fetch ALL grades for students in this group at once
        const studentIds = students.map(s => s.id);
        const allGrades = await db.calificaciones
          .where('estudianteId')
          .anyOf(studentIds)
          .toArray();

        // Aggregate per student
        let totalSum = 0;
        let totalCount = 0;
        let destacado = 0;
        let enDesarrollo = 0;
        let requiereApoyo = 0;

        const gradesByStudent = new Map();
        for (const grade of allGrades) {
          if (!gradesByStudent.has(grade.estudianteId)) {
            gradesByStudent.set(grade.estudianteId, []);
          }
          gradesByStudent.get(grade.estudianteId).push(grade);
        }

        for (const student of students) {
          const studentGrades = gradesByStudent.get(student.id) || [];
          if (studentGrades.length === 0) continue;

          const avg = studentGrades.reduce((sum, g) => sum + g.valor, 0) / studentGrades.length;
          totalSum += avg;
          totalCount++;

          if (avg >= DOMAIN_THRESHOLDS.DESTACADO) destacado++;
          else if (avg >= DOMAIN_THRESHOLDS.EN_DESARROLLO) enDesarrollo++;
          else requiereApoyo++;
        }

        stats.push({
          id: group.id,
          nombre: group.nombre,
          grado: group.grado,
          alumnos: students.length,
          temas: topics.length,
          promedio: totalCount > 0 ? Math.round((totalSum / totalCount) * 10) / 10 : null,
          destacado,
          enDesarrollo,
          requiereApoyo,
        });
      }
      return stats;
    },
    [groupIds],
    []
  );

  // Pendientes por calificar — bulk query pattern
  const pendingEvaluations = useLiveQuery(
    async () => {
      if (!activeGroupId) return [];

      const topics = await db.temas.where('grupoId').equals(activeGroupId).toArray();
      if (topics.length === 0) return [];

      const topicIds = topics.map(t => t.id);
      const evaluations = await db.evaluaciones.toArray();
      const groupEvals = evaluations.filter(e => topicIds.includes(e.temaId));

      if (groupEvals.length === 0) return [];

      const students = await db.estudiantes
        .where('grupoId')
        .equals(activeGroupId)
        .and(s => s.activo === true)
        .toArray();

      const totalStudents = students.length;
      if (totalStudents === 0) return [];

      // Bulk: fetch grade counts for all relevant evaluations at once
      const evalIds = groupEvals.map(e => e.id);
      const allGrades = await db.calificaciones
        .where('evaluacionId')
        .anyOf(evalIds)
        .toArray();

      // Count grades per evaluation
      const gradeCountByEval = new Map();
      for (const grade of allGrades) {
        gradeCountByEval.set(grade.evaluacionId, (gradeCountByEval.get(grade.evaluacionId) || 0) + 1);
      }

      const pending = [];
      for (const ev of groupEvals) {
        const gradedCount = gradeCountByEval.get(ev.id) || 0;
        if (gradedCount < totalStudents) {
          const topic = topics.find(t => t.id === ev.temaId);
          pending.push({
            id: ev.id,
            nombre: ev.nombre,
            tema: topic?.nombre || 'Sin tema',
            temaId: ev.temaId,
            fecha: ev.fecha || '',
            pendientes: totalStudents - gradedCount,
            total: totalStudents,
          });
        }
      }

      return pending
        .sort((a, b) => {
          if (!a.fecha && !b.fecha) return 0;
          if (!a.fecha) return 1;
          if (!b.fecha) return -1;
          return a.fecha.localeCompare(b.fecha);
        })
        .slice(0, 8);
    },
    [activeGroupId],
    []
  );

  // Próximos eventos (desde hoy en adelante)
  const upcomingEvents = useLiveQuery(
    async () => {
      if (!activeGroupId) {
        return await db.eventosCalendario
          .where('fecha')
          .aboveOrEqual(today)
          .limit(5)
          .toArray();
      }
      return await db.eventosCalendario
        .where('[grupoId+fecha]')
        .between([activeGroupId, today], [activeGroupId, '9999-12-31'], true, true)
        .limit(5)
        .toArray();
    },
    [activeGroupId, today],
    []
  );

  // Event dates for the mini calendar
  const allEventDates = useLiveQuery(
    async () => {
      if (!activeGroupId) return [];
      const events = await db.eventosCalendario
        .where('grupoId')
        .equals(activeGroupId)
        .toArray();
      return events.map(e => e.fecha);
    },
    [activeGroupId],
    []
  );

  return (
    <div className={styles.screen}>
      <header className={styles.header}>
        <h1 className={styles.title}>Inicio</h1>
        <p className={styles.subtitle}>
          Bienvenido al sistema de trackeo de calificaciones
        </p>
      </header>

      <section className={styles.groupSection} aria-label="Selector de grupo">
        <div className={styles.groupPills}>
          {groups.map((group) => (
            <button
              key={group.id}
              type="button"
              className={`${styles.groupPill} ${group.id === activeGroupId ? styles.groupPillActive : ''}`}
              onClick={() => setActiveGroupId(group.id)}
              disabled={loading}
              aria-pressed={group.id === activeGroupId}
            >
              {group.nombre} — {group.grado}
            </button>
          ))}
        </div>
      </section>

      {/* Banner contextual de sugerencias */}
      <ContextualBanner suggestions={contextualSuggestions} />

      {/* Alertas de alumnos en riesgo */}
      <RiskAlertsBanner alerts={studentAlerts} onDismiss={dismissAlert} />

      <div className={styles.mainLayout}>
        {/* Columna izquierda: Mis Grupos + Funcionalidades */}
        <div className={styles.leftColumn}>
          {groupStats && groupStats.length > 0 && (
            <section className={styles.groupCardsSection} aria-label="Mis grupos">
              <h2 className={styles.sectionTitle}>Mis Grupos</h2>
              <div className={styles.groupCardsGrid}>
                {groupStats.map((g) => (
                  <GroupCard
                    key={g.id}
                    group={g}
                    bimestre={bimestre}
                    courseProgress={courseProgress}
                    isActive={g.id === activeGroupId}
                    onSelect={setActiveGroupId}
                  />
                ))}
              </div>
            </section>
          )}

          <QuickAccess />

          <QuickNav />
        </div>

        {/* Columna derecha: Panel lateral */}
        <aside className={styles.sidePanel} aria-label="Panel informativo">
          <MiDiaTimeline items={miDiaItems} pendientes={miDiaPendientes} loading={miDiaLoading} />
          <PendientesPanel
            pendientes={pendingEvaluations || []}
            eventDates={allEventDates || []}
            events={upcomingEvents || []}
            hasGroup={!!activeGroupId}
          />
          <LogrosWidget logros={logros} rachaActual={rachaActual} visible={logrosVisible} />
        </aside>
      </div>
    </div>
  );
}
