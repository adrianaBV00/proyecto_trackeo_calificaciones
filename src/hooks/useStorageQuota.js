import { useState, useEffect, useCallback, useRef } from 'react';
import { LIMITS } from '../data/constants.js';

/**
 * Hook para monitorear el uso de almacenamiento del navegador.
 * Detecta cuando el uso alcanza el 90% de la cuota disponible y notifica.
 *
 * @returns {{ usagePercent: number, isWarning: boolean, usedMB: number, totalMB: number }}
 */
export function useStorageQuota() {
  const [usagePercent, setUsagePercent] = useState(0);
  const [isWarning, setIsWarning] = useState(false);
  const [usedMB, setUsedMB] = useState(0);
  const [totalMB, setTotalMB] = useState(0);

  const mountedRef = useRef(true);
  const pollIntervalRef = useRef(null);

  /**
   * Consulta la cuota de almacenamiento actual usando la Storage Manager API.
   */
  const checkStorageQuota = useCallback(async () => {
    if (!mountedRef.current) return;

    if (!navigator.storage || !navigator.storage.estimate) {
      // API no disponible — no se puede monitorear
      return;
    }

    try {
      const estimate = await navigator.storage.estimate();
      const usage = estimate.usage || 0;
      const quota = estimate.quota || 1;

      const percent = Math.round((usage / quota) * 100);
      const usedInMB = Math.round((usage / (1024 * 1024)) * 100) / 100;
      const totalInMB = Math.round((quota / (1024 * 1024)) * 100) / 100;

      if (mountedRef.current) {
        setUsagePercent(percent);
        setUsedMB(usedInMB);
        setTotalMB(totalInMB);
        setIsWarning(percent >= LIMITS.STORAGE_WARNING_PERCENT);
      }
    } catch {
      // Error al consultar — mantener valores actuales
    }
  }, []);

  // Inicializar y configurar polling
  useEffect(() => {
    mountedRef.current = true;

    // Consultar inmediatamente
    checkStorageQuota();

    // Poll cada 60 segundos para detectar cambios en el uso
    pollIntervalRef.current = setInterval(() => {
      checkStorageQuota();
    }, 60000);

    return () => {
      mountedRef.current = false;
      if (pollIntervalRef.current) {
        clearInterval(pollIntervalRef.current);
      }
    };
  }, [checkStorageQuota]);

  return {
    usagePercent,
    isWarning,
    usedMB,
    totalMB
  };
}

export default useStorageQuota;
