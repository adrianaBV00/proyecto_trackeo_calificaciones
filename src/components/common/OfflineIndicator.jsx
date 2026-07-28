import { useState, useEffect, useCallback } from 'react';
import { CheckCircle, CloudArrowUp, WifiHigh, WifiSlash, ArrowsClockwise } from '@phosphor-icons/react';
import { useOfflineStatus } from '../../hooks/useOfflineStatus.js';
import { useSyncContext } from '../../context/SyncContext.jsx';
import { getPendingSyncDetails } from '../../services/syncService.js';
import styles from './OfflineIndicator.module.css';

const TABLA_LABELS = {
  grupos: 'Grupos',
  estudiantes: 'Estudiantes',
  temas: 'Temas',
  evaluaciones: 'Evaluaciones',
  calificaciones: 'Calificaciones',
  asistencias: 'Asistencias',
  eventosCalendario: 'Eventos',
};

/**
 * Indicador de estado de conexión y sincronización.
 * Siempre visible — muestra claramente:
 * - 🟢 Online + sincronizado
 * - 🟡 Online + pendientes (con botón de sync manual)
 * - 🔴 Offline (datos seguros localmente)
 * - ⏳ Sincronizando...
 */
export default function OfflineIndicator() {
  const { isOnline, pendingSyncCount } = useOfflineStatus();
  const { isSyncing, triggerSync } = useSyncContext();
  const [expanded, setExpanded] = useState(false);
  const [pendingDetails, setPendingDetails] = useState([]);

  // Determine state
  let syncState = 'synced';
  if (isSyncing) syncState = 'syncing';
  else if (!isOnline) syncState = 'offline';
  else if (pendingSyncCount > 0) syncState = 'pending';

  // Load details when expanded
  const loadDetails = useCallback(async () => {
    try {
      const details = await getPendingSyncDetails();
      setPendingDetails(details);
    } catch { setPendingDetails([]); }
  }, []);

  useEffect(() => {
    if (expanded && pendingSyncCount > 0) loadDetails();
  }, [expanded, pendingSyncCount, loadDetails]);

  const handleToggle = () => setExpanded(prev => !prev);

  const handleSync = (e) => {
    e.stopPropagation();
    triggerSync();
  };

  return (
    <div className={styles.container} role="status" aria-live="polite">
      <div
        className={`${styles.bar} ${styles[syncState]}`}
        onClick={handleToggle}
        role="button"
        tabIndex={0}
        aria-expanded={expanded}
        aria-label={getAriaLabel(syncState, pendingSyncCount, isOnline)}
      >
        {/* Left: icon + status text */}
        <span className={styles.statusIcon}>
          {syncState === 'synced' && <WifiHigh size={14} weight="bold" />}
          {syncState === 'pending' && <CloudArrowUp size={14} weight="bold" />}
          {syncState === 'offline' && <WifiSlash size={14} weight="bold" />}
          {syncState === 'syncing' && <ArrowsClockwise size={14} weight="bold" className={styles.spinning} />}
        </span>

        <span className={styles.statusText}>
          {syncState === 'synced' && 'Conectado — todo guardado'}
          {syncState === 'pending' && `${pendingSyncCount} ${pendingSyncCount === 1 ? 'cambio' : 'cambios'} por sincronizar`}
          {syncState === 'offline' && 'Sin conexión — datos seguros en tu dispositivo'}
          {syncState === 'syncing' && 'Sincronizando...'}
        </span>

        {/* Right: sync button (only when pending + online) */}
        {syncState === 'pending' && (
          <button
            type="button"
            className={styles.syncBtn}
            onClick={handleSync}
            aria-label="Sincronizar ahora"
            title="Sincronizar ahora"
          >
            <ArrowsClockwise size={14} weight="bold" />
            Sincronizar
          </button>
        )}

        {/* Connection dot */}
        <span className={`${styles.dot} ${isOnline ? styles.dotOnline : styles.dotOffline}`} aria-hidden="true" />
      </div>

      {/* Expanded details */}
      {expanded && pendingSyncCount > 0 && (
        <div className={styles.details}>
          {pendingDetails.length === 0 ? (
            <p className={styles.detailEmpty}>Cargando...</p>
          ) : (
            <ul className={styles.detailList}>
              {pendingDetails.map(({ tabla, count }) => (
                <li key={tabla} className={styles.detailItem}>
                  <span className={styles.detailTable}>{TABLA_LABELS[tabla] || tabla}</span>
                  <span className={styles.detailCount}>{count}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}

function getAriaLabel(syncState, pendingSyncCount, isOnline) {
  if (syncState === 'synced') return 'Conectado, todo sincronizado';
  if (syncState === 'syncing') return 'Sincronizando datos con la nube';
  if (syncState === 'offline') return 'Sin conexión a internet. Los datos están seguros en tu dispositivo.';
  return `${pendingSyncCount} cambios pendientes de sincronizar. ${isOnline ? 'Toca para sincronizar.' : ''}`;
}
