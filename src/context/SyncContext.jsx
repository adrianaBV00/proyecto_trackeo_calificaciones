import { createContext, useContext } from 'react';
import PropTypes from 'prop-types';
import { useSync } from '../hooks/useSync.js';
import { useOfflineStatus } from '../hooks/useOfflineStatus.js';

const SyncContext = createContext(null);

/**
 * Provider de estado de sincronización global.
 * Combina useSync y useOfflineStatus para exponer
 * un estado unificado de conectividad y sincronización.
 */
export function SyncProvider({ children }) {
  const { isSyncing, syncError, triggerSync } = useSync();
  const { isOnline, pendingSyncCount } = useOfflineStatus();

  const value = {
    isOnline,
    isSyncing,
    pendingSyncCount,
    triggerSync,
    syncError
  };

  return (
    <SyncContext.Provider value={value}>
      {children}
    </SyncContext.Provider>
  );
}

SyncProvider.propTypes = {
  children: PropTypes.node.isRequired
};

/**
 * Hook para acceder al contexto de sincronización.
 * @returns {{ isOnline: boolean, isSyncing: boolean, pendingSyncCount: number, triggerSync: Function, syncError: string|null }}
 */
export function useSyncContext() {
  const context = useContext(SyncContext);
  if (!context) {
    throw new Error('useSyncContext debe usarse dentro de un SyncProvider');
  }
  return context;
}

export default SyncContext;
