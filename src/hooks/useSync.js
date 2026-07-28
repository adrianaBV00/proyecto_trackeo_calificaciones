import { useState, useEffect, useCallback, useRef } from 'react';
import {
  runSync,
  getSyncStatus,
  onSyncEvent,
  enableAutoSync,
  disableAutoSync,
  updateSyncToken,
} from '../services/syncService.js';

/**
 * Hook para gestionar la sincronización de datos con AWS.
 * Integra el syncService con el ciclo de vida de React.
 *
 * - Escucha eventos del syncService para actualizar UI
 * - Auto-sync al reconectar o cada 5 min (delegado al servicio)
 * - Permite sync manual con triggerSync()
 *
 * @param {string|null} authToken - JWT de Cognito (null = modo offline sin backend)
 * @returns {{ isSyncing: boolean, lastSyncResult: object|null, syncError: string|null, triggerSync: Function }}
 */
export function useSync(authToken = null) {
  const [isSyncing, setIsSyncing] = useState(false);
  const [lastSyncResult, setLastSyncResult] = useState(null);
  const [syncError, setSyncError] = useState(null);

  const mountedRef = useRef(true);
  const tokenRef = useRef(authToken);

  // Update token ref when it changes
  useEffect(() => {
    tokenRef.current = authToken;
    updateSyncToken(authToken);
    // Trigger immediate sync when token becomes available
    if (authToken && mountedRef.current) {
      runSync(authToken);
    }
  }, [authToken]);

  // Enable auto-sync on mount, disable on unmount
  useEffect(() => {
    mountedRef.current = true;
    enableAutoSync(authToken);

    // Listen to sync events from the service
    const unsubscribe = onSyncEvent((event, data) => {
      if (!mountedRef.current) return;

      if (event === 'sync_start') {
        setIsSyncing(true);
        setSyncError(null);
      } else if (event === 'sync_complete') {
        setIsSyncing(false);
        setLastSyncResult(data);
        if (data.error) {
          setSyncError(data.error);
        } else {
          setSyncError(null);
        }
      } else if (event === 'auth_expired') {
        setSyncError('Sesión expirada. Inicia sesión nuevamente.');
      }
    });

    return () => {
      mountedRef.current = false;
      disableAutoSync();
      unsubscribe();
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  /**
   * Ejecuta sincronización manual.
   */
  const triggerSync = useCallback(async () => {
    if (!mountedRef.current) return null;
    const result = await runSync(tokenRef.current);
    return result;
  }, []);

  return {
    isSyncing,
    lastSyncResult,
    syncError,
    triggerSync,
  };
}

export default useSync;
