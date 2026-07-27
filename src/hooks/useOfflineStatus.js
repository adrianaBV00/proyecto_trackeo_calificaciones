import { useState, useEffect, useCallback, useRef } from 'react';
import { getPendingSyncCount, getSyncStatus } from '../services/syncService.js';

/**
 * Hook para monitorear el estado de conexión offline/online de la aplicación.
 * Escucha eventos de window online/offline, rastrea pendientes de sync,
 * última fecha de sincronización y uso de almacenamiento.
 *
 * @returns {{ isOnline: boolean, pendingSyncCount: number, lastSyncDate: Date|null, storageUsagePercent: number }}
 */
export function useOfflineStatus() {
  const [isOnline, setIsOnline] = useState(
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  const [pendingSyncCount, setPendingSyncCount] = useState(0);
  const [lastSyncDate, setLastSyncDate] = useState(null);
  const [storageUsagePercent, setStorageUsagePercent] = useState(0);

  const mountedRef = useRef(true);
  const pollIntervalRef = useRef(null);

  /**
   * Actualiza el conteo de registros pendientes de sincronización.
   */
  const updatePendingCount = useCallback(async () => {
    if (!mountedRef.current) return;
    try {
      const count = await getPendingSyncCount();
      if (mountedRef.current) {
        setPendingSyncCount(count);
      }
    } catch {
      // Silenciar errores de consulta
    }
  }, []);

  /**
   * Actualiza la fecha de última sincronización desde el servicio.
   */
  const updateLastSyncDate = useCallback(() => {
    if (!mountedRef.current) return;
    const status = getSyncStatus();
    setLastSyncDate(status.lastSyncDate);
  }, []);

  /**
   * Consulta el uso de almacenamiento vía Storage Manager API.
   */
  const updateStorageUsage = useCallback(async () => {
    if (!mountedRef.current) return;

    if (navigator.storage && navigator.storage.estimate) {
      try {
        const estimate = await navigator.storage.estimate();
        const usage = estimate.usage || 0;
        const quota = estimate.quota || 1;
        const percent = Math.round((usage / quota) * 100);
        if (mountedRef.current) {
          setStorageUsagePercent(percent);
        }
      } catch {
        // Storage API no disponible o error
      }
    }
  }, []);

  // Escuchar eventos online/offline
  useEffect(() => {
    mountedRef.current = true;

    const handleOnline = () => {
      if (mountedRef.current) setIsOnline(true);
    };

    const handleOffline = () => {
      if (mountedRef.current) setIsOnline(false);
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  // Polling periódico para actualizar pendientes y storage
  useEffect(() => {
    // Actualizar inmediatamente
    updatePendingCount();
    updateLastSyncDate();
    updateStorageUsage();

    // Poll cada 30 segundos
    pollIntervalRef.current = setInterval(() => {
      updatePendingCount();
      updateLastSyncDate();
      updateStorageUsage();
    }, 30000);

    return () => {
      mountedRef.current = false;
      if (pollIntervalRef.current) {
        clearInterval(pollIntervalRef.current);
      }
    };
  }, [updatePendingCount, updateLastSyncDate, updateStorageUsage]);

  return {
    isOnline,
    pendingSyncCount,
    lastSyncDate,
    storageUsagePercent
  };
}

export default useOfflineStatus;
