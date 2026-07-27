import { useState, useEffect, useCallback } from 'react';
import { CheckCircle, CloudArrowUp, WifiSlash, CaretDown, CaretUp } from '@phosphor-icons/react';
import { useOfflineStatus } from '../../hooks/useOfflineStatus.js';
import { getPendingSyncDetails } from '../../services/syncService.js';
import styles from './OfflineIndicator.module.css';

/**
 * Nombres legibles para las tablas de la base de datos.
 */
const TABLA_LABELS = {
  grupos: 'Grupos',
  estudiantes: 'Estudiantes',
  temas: 'Temas',
  evaluaciones: 'Evaluaciones',
  calificaciones: 'Calificaciones',
  asistencias: 'Asistencias',
  eventosCalendario: 'Eventos',
  retroalimentaciones: 'Retroalimentaciones',
  conductaRegistros: 'Conducta',
  cicloEscolar: 'Ciclo escolar',
  notasAlumno: 'Notas'
};

/**
 * Nombres legibles para las operaciones.
 */
const OPERACION_LABELS = {
  create: 'creación',
  update: 'actualización',
  delete: 'eliminación'
};

/**
 * Determina el estado de sincronización actual.
 * @param {boolean} isOnline
 * @param {number} pendingSyncCount
 * @returns {'synced' | 'pending' | 'offline'}
 */
function getSyncState(isOnline, pendingSyncCount) {
  if (!isOnline) return 'offline';
  if (pendingSyncCount > 0) return 'pending';
  return 'synced';
}

/**
 * Indicador permanente del estado de sincronización.
 * Muestra siempre uno de tres estados:
 * - "✓ Todo guardado" cuando no hay pendientes
 * - "⏳ N cambios pendientes" cuando hay datos sin sincronizar
 * - "⚠ Sin conexión — datos seguros localmente" cuando está offline
 *
 * Al tocar, muestra un detalle de los cambios pendientes.
 */
export default function OfflineIndicator() {
  const { isOnline, pendingSyncCount } = useOfflineStatus();
  const [expanded, setExpanded] = useState(false);
  const [pendingDetails, setPendingDetails] = useState([]);

  const syncState = getSyncState(isOnline, pendingSyncCount);

  /**
   * Carga detalles de los pendientes al expandir.
   */
  const loadDetails = useCallback(async () => {
    try {
      const details = await getPendingSyncDetails();
      setPendingDetails(details);
    } catch {
      setPendingDetails([]);
    }
  }, []);

  useEffect(() => {
    if (expanded && pendingSyncCount > 0) {
      loadDetails();
    }
  }, [expanded, pendingSyncCount, loadDetails]);

  /**
   * Agrupa pendientes por tabla para el detalle.
   */
  const groupedDetails = pendingDetails.reduce((acc, item) => {
    const key = item.tabla || 'otros';
    if (!acc[key]) acc[key] = [];
    acc[key].push(item);
    return acc;
  }, {});

  const handleToggle = () => {
    if (syncState !== 'synced') {
      setExpanded(prev => !prev);
    }
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      handleToggle();
    }
  };

  const stateClass = styles[syncState];
  const isInteractive = syncState !== 'synced';

  // No mostrar el indicador cuando todo está sincronizado — solo mostrar cuando hay info útil
  if (syncState === 'synced') {
    return null;
  }

  return (
    <div className={styles.container} role="status" aria-live="polite">
      <div
        className={`${styles.indicator} ${stateClass}`}
        onClick={handleToggle}
        onKeyDown={handleKeyDown}
        role={isInteractive ? 'button' : undefined}
        tabIndex={isInteractive ? 0 : undefined}
        aria-expanded={isInteractive ? expanded : undefined}
        aria-label={getAriaLabel(syncState, pendingSyncCount)}
      >
        <span className={styles.icon}>
          {syncState === 'synced' && <CheckCircle size={16} weight="bold" />}
          {syncState === 'pending' && <CloudArrowUp size={16} weight="bold" />}
          {syncState === 'offline' && <WifiSlash size={16} weight="bold" />}
        </span>
        <span className={styles.label}>
          {syncState === 'synced' && 'Todo guardado'}
          {syncState === 'pending' && `${pendingSyncCount} ${pendingSyncCount === 1 ? 'cambio pendiente' : 'cambios pendientes'}`}
          {syncState === 'offline' && 'Sin conexión — datos seguros localmente'}
        </span>
        {isInteractive && (
          <span className={styles.caret} aria-hidden="true">
            {expanded ? <CaretUp size={12} weight="bold" /> : <CaretDown size={12} weight="bold" />}
          </span>
        )}
      </div>

      {expanded && pendingSyncCount > 0 && (
        <div className={styles.details} role="region" aria-label="Detalles de cambios pendientes">
          {Object.keys(groupedDetails).length === 0 ? (
            <p className={styles.detailEmpty}>Cargando detalles...</p>
          ) : (
            <ul className={styles.detailList}>
              {Object.entries(groupedDetails).map(([tabla, items]) => (
                <li key={tabla} className={styles.detailItem}>
                  <span className={styles.detailTable}>
                    {TABLA_LABELS[tabla] || tabla}
                  </span>
                  <span className={styles.detailCount}>
                    {items.length} {items.length === 1 ? 'cambio' : 'cambios'}
                  </span>
                  <span className={styles.detailOps}>
                    {summarizeOps(items)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}

/**
 * Genera el aria-label según el estado.
 */
function getAriaLabel(syncState, pendingSyncCount) {
  switch (syncState) {
    case 'synced':
      return 'Todo guardado, sincronización al día';
    case 'pending':
      return `${pendingSyncCount} ${pendingSyncCount === 1 ? 'cambio pendiente' : 'cambios pendientes'} de sincronizar. Toca para ver detalles.`;
    case 'offline':
      return 'Sin conexión a internet. Los datos están seguros localmente. Toca para ver detalles.';
    default:
      return 'Estado de sincronización';
  }
}

/**
 * Resume las operaciones de un grupo de items pendientes.
 */
function summarizeOps(items) {
  const counts = {};
  for (const item of items) {
    const op = item.operacion || 'update';
    counts[op] = (counts[op] || 0) + 1;
  }
  return Object.entries(counts)
    .map(([op, count]) => `${count} ${OPERACION_LABELS[op] || op}`)
    .join(', ');
}
