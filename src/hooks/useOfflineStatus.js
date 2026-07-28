import { useState, useEffect, useCallback, useRef } from 'react';
import { getPendingCount, getSyncStatus } from '../services/syncService.js';

/**
 * Hook para monitorear el estado de conexión y pendientes de sincronización.
 *
 * @returns {{
 *   isOnline: boolean,
 *   pendingSyncCount: number,
 *   lastSyncDate: string|null,
 *   storageUsagePercent: number
 * }}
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

  const updatePendingCount = useCallback(async () => {
    if (!mountedRef.current) return;
    try {
      const count = await getPendingCount();
      if (mountedRef.current) setPendingSyncCount(count);
    } catch { /* silent */ }
  }, []);

  const updateLastSyncDate = useCallback(() => {
    if (!mountedRef.current) return;
    const status = getSyncStatus();
    setLastSyncDate(status.lastSync);
  }, []);

  const updateStorageUsage = useCallback(async () => {
    if (!mountedRef.current) return;
    if (navigator.storage && navigator.storage.estimate) {
      try {
        const estimate = await navigator.storage.estimate();
        const usage = estimate.usage || 0;
        const quota = estimate.quota || 1;
        if (mountedRef.current) setStorageUsagePercent(Math.round((usage / quota) * 100));
      } catch { /* silent */ }
    }
  }, []);

  // Online/offline listeners
  useEffect(() => {
    mountedRef.current = true;
    const handleOnline = () => { if (mountedRef.current) setIsOnline(true); };
    const handleOffline = () => { if (mountedRef.current) setIsOnline(false); };
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  // Polling every 30s
  useEffect(() => {
    updatePendingCount();
    updateLastSyncDate();
    updateStorageUsage();

    pollIntervalRef.current = setInterval(() => {
      updatePendingCount();
      updateLastSyncDate();
      updateStorageUsage();
    }, 30000);

    return () => {
      mountedRef.current = false;
      if (pollIntervalRef.current) clearInterval(pollIntervalRef.current);
    };
  }, [updatePendingCount, updateLastSyncDate, updateStorageUsage]);

  return { isOnline, pendingSyncCount, lastSyncDate, storageUsagePercent };
}

export default useOfflineStatus;
