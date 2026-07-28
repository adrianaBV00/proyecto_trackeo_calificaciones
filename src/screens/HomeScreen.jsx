import { useMemo, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import {
  CalendarCheck,
  PencilSimple,
  CalendarBlank,
  Calendar,
  BookOpen,
  Gear,
  Check,
  Hourglass,
  CalendarDots,
  Users,
} from '@phosphor-icons/react';
import { useAppContext } from '../context/AppContext.jsx';
import { useGroupContext } from '../context/GroupContext.jsx';
import useConfigStatus from '../hooks/useConfigStatus.js';
import { db } from '../data/db.js';
import styles from './HomeScreen.module.css';

/**
 * Pantalla de Inicio simplificada — "Tu Día".
 * Muestra: saludo, acciones del día, acceso rápido y resumen del grupo activo.
 * Auto-selecciona el primer grupo si no hay ninguno activo.
 */
export default function HomeScreen() {
  const { activeGroupId, setActiveGroupId } = useAppContext();
  const { group, students, topics } = useGroupContext();
  const navigate = useNavigate();
  const configStatus = useConfigStatus();

  const today = useMemo(() => new Date().toISOString().split('T')[0], []);

  // ─── Onboarding: si no hay ciclo ni grupos, redirigir al wizard ────────────
  useEffect(() => {
    if (!configStatus.loading && !configStatus.ciclo && !configStatus.grupos) {
      navigate('/nuevo-ciclo', { replace: true });
    }
  }, [configStatus.loading, configStatus.ciclo, configStatus.grupos, navigate]);

  // Obtener todos los grupos para auto-selección
  const allGroups = useLiveQuery(async () => {
    try {
      return await db.grupos.toArray();
    } catch { return []; }
  }, []) ?? [];

  // Auto-seleccionar primer grupo si no hay activo y hay grupos disponibles
  const firstGroupId = allGroups.length > 0 ? allGroups[0].id : null;
  useEffect(() => {
    if (!activeGroupId && firstGroupId) {
      setActiveGroupId(firstGroupId);
    }
  }, [activeGroupId, firstGroupId, setActiveGroupId]);

  const greeting = useMemo(() => {
    const hour = new Date().getHours();
    if (hour < 12) return 'Buenos días';
    if (hour < 18) return 'Buenas tardes';
    return 'Buenas noches';
  }, []);

  const todayFormatted = useMemo(() => {
    return new Date().toLocaleDateString('es-MX', {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
    });
  }, []);

  // User name from session
  const userName = useLiveQuery(async () => {
    try {
      const session = await db.sesionUsuario.where('activa').equals(1).first();
      return session?.nombre || null;
    } catch { return null; }
  }, []);

  const displayName = userName
    ? userName.split(' ')[0]
    : 'Profe';

  // ¿Ya se pasó lista hoy?
  const attendanceDone = useLiveQuery(async () => {
    if (!activeGroupId) return false;
    const records = await db.asistencias
      .where('[grupoId+fecha]')
      .equals([activeGroupId, today])
      .count();
    return records > 0;
  }, [activeGroupId, today], false);

  // Eventos de hoy
  const todayEventsCount = useLiveQuery(async () => {
    if (!activeGroupId) return 0;
    const groupEvents = await db.eventosCalendario
      .where('[grupoId+fecha]')
      .equals([activeGroupId, today])
      .count();
    const globalEvents = await db.eventosCalendario
      .where('fecha')
      .equals(today)
      .and(e => e.grupoId === null || e.grupoId === undefined)
      .count();
    return groupEvents + globalEvents;
  }, [activeGroupId, today], 0);

  // Evaluaciones pendientes por calificar
  const pendingCount = useLiveQuery(async () => {
    if (!activeGroupId || !topics || topics.length === 0 || !students || students.length === 0) return 0;
    try {
      const topicIds = topics.map(t => t.id);
      const evaluations = await db.evaluaciones.toArray();
      const dueEvals = evaluations.filter(e => topicIds.includes(e.temaId) && e.fecha && e.fecha <= today);
      if (dueEvals.length === 0) return 0;

      const evalIds = dueEvals.map(e => e.id);
      const allGrades = await db.calificaciones
        .where('evaluacionId')
        .anyOf(evalIds)
        .toArray();

      const gradeCountByEval = new Map();
      allGrades.forEach(g => {
        gradeCountByEval.set(g.evaluacionId, (gradeCountByEval.get(g.evaluacionId) || 0) + 1);
      });

      let count = 0;
      for (const ev of dueEvals) {
        const graded = gradeCountByEval.get(ev.id) || 0;
        if (graded < students.length) count++;
      }
      return count;
    } catch { return 0; }
  }, [activeGroupId, topics?.length, students?.length, today], 0);

  // Quick access items
  const quickItems = [
    { path: '/asistencia', label: 'Asistencia', Icon: CalendarCheck, color: '#16A34A' },
    { path: '/calificaciones', label: 'Calificaciones', Icon: PencilSimple, color: '#1B3A5C' },
    { path: '/planeacion', label: 'Planeación', Icon: CalendarBlank, color: '#F5A623' },
    { path: '/calendario', label: 'Calendario', Icon: Calendar, color: '#E99A1E' },
    { path: '/temas', label: 'Temas', Icon: BookOpen, color: '#7C3AED' },
    { path: '/configuracion', label: 'Configuración', Icon: Gear, color: '#6B7280' },
  ];

  return (
    <div className={styles.screen}>
      {/* Saludo */}
      <header className={styles.header}>
        <h1 className={styles.greeting}>{greeting}, {displayName} 👋</h1>
        <p className={styles.dateText}>{todayFormatted}</p>
      </header>

      {/* Tu Día — 3 acciones principales */}
      <section className={styles.tuDia} aria-label="Tu día">
        <h2 className={styles.sectionTitle}>Tu día</h2>
        <div className={styles.tuDiaCards}>
          {/* Asistencia */}
          <button
            className={`${styles.dayCard} ${attendanceDone ? styles.dayCardDone : ''}`}
            onClick={() => navigate('/asistencia')}
            type="button"
          >
            <div className={`${styles.dayCardIcon} ${attendanceDone ? styles.iconDone : styles.iconPending}`}>
              {attendanceDone ? <Check size={20} weight="bold" /> : <CalendarCheck size={20} weight="bold" />}
            </div>
            <div className={styles.dayCardText}>
              <span className={styles.dayCardTitle}>
                {attendanceDone ? 'Lista pasada ✓' : 'Pasar lista'}
              </span>
              <span className={styles.dayCardSub}>
                {attendanceDone ? 'Completada hoy' : 'Aún no registrada'}
              </span>
            </div>
          </button>

          {/* Eventos */}
          <button
            className={styles.dayCard}
            onClick={() => navigate('/calendario')}
            type="button"
          >
            <div className={`${styles.dayCardIcon} ${styles.iconEvents}`}>
              <CalendarDots size={20} weight="bold" />
            </div>
            <div className={styles.dayCardText}>
              <span className={styles.dayCardTitle}>
                {todayEventsCount} {todayEventsCount === 1 ? 'evento' : 'eventos'} hoy
              </span>
              <span className={styles.dayCardSub}>Ver calendario</span>
            </div>
          </button>

          {/* Pendientes */}
          <button
            className={`${styles.dayCard} ${pendingCount > 0 ? styles.dayCardAlert : ''}`}
            onClick={() => navigate('/calificaciones')}
            type="button"
          >
            <div className={`${styles.dayCardIcon} ${pendingCount > 0 ? styles.iconAlert : styles.iconNeutral}`}>
              <Hourglass size={20} weight="bold" />
            </div>
            <div className={styles.dayCardText}>
              <span className={styles.dayCardTitle}>
                {pendingCount > 0 ? `${pendingCount} pendiente${pendingCount > 1 ? 's' : ''}` : 'Sin pendientes'}
              </span>
              <span className={styles.dayCardSub}>
                {pendingCount > 0 ? 'Por calificar' : 'Todo al día'}
              </span>
            </div>
          </button>
        </div>
      </section>

      {/* Acceso rápido */}
      <section className={styles.quickAccess} aria-label="Acceso rápido">
        <h2 className={styles.sectionTitle}>Acceso rápido</h2>
        <div className={styles.quickGrid}>
          {quickItems.map(({ path, label, Icon, color }) => (
            <button
              key={path}
              className={styles.quickCard}
              onClick={() => navigate(path)}
              type="button"
            >
              <div className={styles.quickIcon} style={{ backgroundColor: `${color}15`, color }}>
                <Icon size={24} weight="regular" />
              </div>
              <span className={styles.quickLabel}>{label}</span>
            </button>
          ))}
        </div>
      </section>

      {/* Resumen del grupo activo */}
      {group && (
        <section className={styles.groupSummary} aria-label="Resumen del grupo">
          <div className={styles.groupSummaryHeader}>
            <Users size={20} weight="regular" />
            <h2 className={styles.groupSummaryTitle}>{group.grado} {group.nombre}</h2>
          </div>
          <div className={styles.groupStats}>
            <div className={styles.stat}>
              <span className={styles.statValue}>{students?.length || 0}</span>
              <span className={styles.statLabel}>Alumnos</span>
            </div>
            <div className={styles.stat}>
              <span className={styles.statValue}>{topics?.length || 0}</span>
              <span className={styles.statLabel}>Temas</span>
            </div>
          </div>
        </section>
      )}

      {!activeGroupId && (
        <section className={styles.noGroup}>
          <Users size={40} weight="regular" className={styles.noGroupIcon} />
          <p className={styles.noGroupTitle}>¡Bienvenido!</p>
          <p className={styles.noGroupText}>
            {allGroups.length === 0
              ? 'Crea tu primer grupo para comenzar a usar la app.'
              : 'Selecciona un grupo desde el header para comenzar.'}
          </p>
          {allGroups.length === 0 && (
            <button
              className={styles.noGroupBtn}
              onClick={() => navigate('/configuracion')}
              type="button"
            >
              Ir a Configuración
            </button>
          )}
        </section>
      )}
    </div>
  );
}
