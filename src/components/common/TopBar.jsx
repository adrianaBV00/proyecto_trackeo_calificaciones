import { useLocation, useNavigate } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { Hourglass } from '@phosphor-icons/react';
import { db } from '../../data/db.js';
import { useAppContext } from '../../context/AppContext.jsx';
import PeriodoSelector from './PeriodoSelector';
import GroupQuickSelector from './GroupQuickSelector';
import Logo from './Logo';
import styles from './TopBar.module.css';

const ROUTE_TITLES = {
  '/': 'Inicio',
  '/calificaciones': 'Calificaciones',
  '/analisis': 'Análisis',
  '/retroalimentacion': 'Retroalimentación',
  '/grupos': 'Grupos',
  '/mis-actividades': 'Mis Actividades',
  '/asistencia': 'Asistencia',
  '/calendario': 'Calendario',
  '/configuracion': 'Configuración',
  '/conducta': 'Conducta',
  '/planeacion': 'Planeación',
  '/reportes-padres': 'Reportes Padres',
  '/rubricas': 'Rúbricas',
  '/listas-cotejo': 'Listas de Cotejo',
  '/importacion': 'Importar',
  '/clase-vivo': 'Clase en Vivo',
  '/nuevo-ciclo': 'Nuevo Ciclo',
  '/mapa-calor': 'Dominio por Concepto',
  '/reportes': 'Reportes',
};

/**
 * Barra superior global rediseñada.
 * Desktop: título de pantalla + selector de grupo + periodo + pendientes accionables.
 * Mobile: logo compacto + grupo activo + periodo + pendientes + avatar.
 */
export default function TopBar() {
  const location = useLocation();
  const navigate = useNavigate();
  const { activeGroupId, activePeriodoId, setActivePeriodoId } = useAppContext();

  // Título de la pantalla actual
  const currentTitle = ROUTE_TITLES[location.pathname] || 'Tracky360';

  // User data reactiva desde la sesión activa
  const userData = useLiveQuery(async () => {
    try {
      const session = await db.sesionUsuario.where('activa').equals(1).first();
      return session || null;
    } catch {
      return null;
    }
  }, []);

  const userInitials = userData?.nombre
    ? userData.nombre.trim().split(/\s+/).slice(0, 2).map(w => w[0].toUpperCase()).join('')
    : '?';

  // Nombre del periodo activo desde config (para badge mobile)
  const periodoActivo = useLiveQuery(async () => {
    if (!activePeriodoId) return null;
    try {
      const id = Number(activePeriodoId);
      if (Number.isNaN(id)) return null;
      return await db.periodosGlobales.get(id) ?? null;
    } catch {
      return null;
    }
  }, [activePeriodoId]);

  const periodoLabel = periodoActivo?.nombre || null;

  // Contar evaluaciones pendientes para HOY (fecha <= hoy, no completamente calificadas)
  const today = new Date().toISOString().split('T')[0];
  const pendingCount = useLiveQuery(
    async () => {
      if (!activeGroupId) return 0;

      const topics = await db.temas.where('grupoId').equals(activeGroupId).toArray();
      if (topics.length === 0) return 0;

      const topicIds = topics.map(t => t.id);
      const evaluations = await db.evaluaciones.toArray();
      const dueEvals = evaluations.filter(e => topicIds.includes(e.temaId) && e.fecha && e.fecha <= today);

      if (dueEvals.length === 0) return 0;

      const students = await db.estudiantes
        .where('grupoId')
        .equals(activeGroupId)
        .and(s => s.activo === true)
        .toArray();

      if (students.length === 0) return 0;

      let count = 0;
      for (const ev of dueEvals) {
        const gradedCount = await db.calificaciones
          .where('evaluacionId')
          .equals(ev.id)
          .count();
        if (gradedCount < students.length) count++;
      }
      return count;
    },
    [activeGroupId, today],
    0
  );

  function handlePendingClick() {
    navigate('/calificaciones');
  }

  return (
    <header className={styles.topBar}>
      {/* Desktop */}
      <div className={styles.desktopBar}>
        <div className={styles.leftGroup}>
          <h1 className={styles.pageTitle}>{currentTitle}</h1>
          <GroupQuickSelector />
        </div>
        <div className={styles.badgeGroup}>
          <PeriodoSelector activePeriodoId={activePeriodoId} onChange={setActivePeriodoId} />
          {pendingCount > 0 && (
            <button
              className={styles.pendingBadge}
              onClick={handlePendingClick}
              type="button"
              aria-label={`${pendingCount} evaluaciones pendientes. Ir a calificaciones.`}
            >
              <Hourglass size={14} weight="fill" />
              {pendingCount} {pendingCount === 1 ? 'pendiente' : 'pendientes'}
            </button>
          )}
        </div>
      </div>

      {/* Mobile */}
      <div className={styles.mobileBar}>
        <Logo size="small" showText={false} />
        <GroupQuickSelector compact />
        {periodoLabel && (
          <span className={styles.periodoBadgeMobile}>{periodoLabel}</span>
        )}
        {pendingCount > 0 && (
          <button
            className={styles.pendingBadgeMobile}
            onClick={handlePendingClick}
            type="button"
            aria-label={`${pendingCount} pendientes`}
          >
            <Hourglass size={13} weight="fill" />
            {pendingCount}
          </button>
        )}
        <div className={styles.avatar} aria-label={`Perfil: ${userData?.nombre || 'Usuario'}`}>
          {userInitials}
        </div>
      </div>
    </header>
  );
}
