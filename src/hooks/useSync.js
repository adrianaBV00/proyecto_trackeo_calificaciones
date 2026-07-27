import { useState, useEffect, useCallback, useRef } from 'react';
import { syncPending, getSyncStatus } from '../services/syncService.js';
import { LIMITS } from '../data/constants.js';

/**
 * Hook para gestionar la sincronización de datos pendientes.
 * Activa la sincronización automáticamente al reconectar (dentro de 30s)
 * y permite sincronización manual.
 *
 * @returns {{ isSyncing: boolean, lastSyncResult: string|null, syncError: string|null, triggerSync: Function }}
 */
export function useSync() {
  const [isSyncing, setIsSyncing] = useState(false);
  const [lastSyncResult, setLastSyncResult] = useState(null);
  const [syncError, setSyncError] = useState(null);

  const mountedRef = useRef(true);
  const syncTimeoutRef = useRef(null);

  // Inicializar con el estado guardado
  useEffect(() => {
    mountedRef.current = true;
    const status = getSyncStatus();
    setLastSyncResult(status.lastResult);

    return () => {
      mountedRef.current = false;
      if (syncTimeoutRef.current) {
        clearTimeout(syncTimeoutRef.current);
      }
    };
  }, []);

  /**
   * Ejecuta la sincronización de datos pendientes.
   * @returns {Promise<{ success: boolean, syncedCount: number, error: string|null }>}
   */
  const triggerSync = useCallback(async () => {
    if (!mountedRef.current) return { success: false, syncedCount: 0, error: 'Componente desmontado' };

    setIsSyncing(true);
    setSyncError(null);

    try {
      const result = await syncPending();

      if (mountedRef.current) {
        setIsSyncing(false);

        if (result.success) {
          setLastSyncResult('success');
          setSyncError(null);
        } else {
          setLastSyncResult('error');
          setSyncError(result.error || 'Error desconocido durante la sincronización');
        }
      }

      return result;
    } catch (err) {
      if (mountedRef.current) {
        setIsSyncing(false);
        setLastSyncResult('error');
        const errorMsg = err.message || 'Error inesperado durante la sincronización';
        setSyncError(errorMsg);
      }

      return {
        success: false,
        syncedCount: 0,
        error: err.message || 'Error inesperado'
      };
    }
  }, []);

  // Auto-sync cuando la conexión se restablece (dentro de 30 segundos)
  useEffect(() => {
    const handleOnline = () => {
      if (!mountedRef.current) return;

      // Limpiar timeout previo si existe
      if (syncTimeoutRef.current) {
        clearTimeout(syncTimeoutRef.current);
      }

      // Programar sincronización dentro de los 30 segundos al reconectar
      syncTimeoutRef.current = setTimeout(() => {
        if (mountedRef.current) {
          triggerSync();
        }
      }, Math.min(LIMITS.SYNC_RECONNECT_TIMEOUT_MS, 5000)); // Iniciar a los 5s, dentro del límite de 30s
    };

    window.addEventListener('online', handleOnline);

    return () => {
      window.removeEventListener('online', handleOnline);
      if (syncTimeoutRef.current) {
        clearTimeout(syncTimeoutRef.current);
      }
    };
  }, [triggerSync]);

  return {
    isSyncing,
    lastSyncResult,
    syncError,
    triggerSync
  };
}

export default useSync;
