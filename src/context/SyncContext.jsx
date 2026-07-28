import { createContext, useContext, useMemo } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import PropTypes from 'prop-types';
import { useSync } from '../hooks/useSync.js';
import { useOfflineStatus } from '../hooks/useOfflineStatus.js';
import { db } from '../data/db.js';

const SyncContext = createContext(null);

/**
 * Provider de estado de sincronización global.
 * Lee el token de Cognito directamente de la sesión activa en DB.
 */
export function SyncProvider({ children }) {
  // Get Cognito token from active session reactively
  const sessionToken = useLiveQuery(async () => {
    try {
      const session = await db.sesionUsuario.where('activa').equals(1).first();
      if (!session?.cognitoTokens?.idToken) return null;
      // Check if token is still valid
      if (session.cognitoTokens.expiresAt && Date.now() < session.cognitoTokens.expiresAt - 60000) {
        return session.cognitoTokens.idToken;
      }
      return null; // Expired — useAuth will refresh on next getActiveSession call
    } catch { return null; }
  }, [], null);

  const { isSyncing, lastSyncResult, syncError, triggerSync } = useSync(sessionToken);
  const { isOnline, pendingSyncCount, lastSyncDate, storageUsagePercent } = useOfflineStatus();

  const value = useMemo(() => ({
    // Connectivity
    isOnline,
    // Sync state
    isSyncing,
    pendingSyncCount,
    lastSyncDate,
    lastSyncResult,
    syncError,
    storageUsagePercent,
    // Actions
    triggerSync,
  }), [isOnline, isSyncing, pendingSyncCount, lastSyncDate, lastSyncResult, syncError, storageUsagePercent, triggerSync]);

  return (
    <SyncContext.Provider value={value}>
      {children}
    </SyncContext.Provider>
  );
}

SyncProvider.propTypes = {
  children: PropTypes.node.isRequired,
};

/**
 * Hook para acceder al contexto de sincronización.
 * @returns {{
 *   isOnline: boolean,
 *   isSyncing: boolean,
 *   pendingSyncCount: number,
 *   lastSyncDate: string|null,
 *   lastSyncResult: { pushed: number, pulled: number, conflicts: number, error: string|null }|null,
 *   syncError: string|null,
 *   storageUsagePercent: number,
 *   triggerSync: () => Promise<object>
 * }}
 */
export function useSyncContext() {
  const context = useContext(SyncContext);
  if (!context) {
    throw new Error('useSyncContext debe usarse dentro de un SyncProvider');
  }
  return context;
}

export default SyncContext;
