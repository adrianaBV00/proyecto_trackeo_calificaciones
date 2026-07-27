import { createContext, useContext, useState, useEffect, useCallback } from 'react';
import PropTypes from 'prop-types';

const STORAGE_KEY_GROUP = 'trackeo_activeGroupId';
const STORAGE_KEY_PERIODO = 'trackeo_activePeriodoId';

const AppContext = createContext(null);

/**
 * Provider de estado global de la aplicación.
 * Gestiona el grupo activo, el tema activo y el periodo activo.
 * Persiste el grupo activo y el periodo activo en localStorage.
 */
export function AppProvider({ children }) {
  const [activeGroupId, setActiveGroupIdState] = useState(() => {
    try {
      return localStorage.getItem(STORAGE_KEY_GROUP) || null;
    } catch {
      return null;
    }
  });

  const [activeTopicId, setActiveTopicId] = useState(null);

  const [activePeriodoId, setActivePeriodoId] = useState(() => {
    try {
      return localStorage.getItem(STORAGE_KEY_PERIODO) || '';
    } catch {
      return '';
    }
  });

  // Persistir activeGroupId en localStorage
  useEffect(() => {
    try {
      if (activeGroupId) {
        localStorage.setItem(STORAGE_KEY_GROUP, activeGroupId);
      } else {
        localStorage.removeItem(STORAGE_KEY_GROUP);
      }
    } catch {
      // localStorage no disponible
    }
  }, [activeGroupId]);

  // Persistir activePeriodoId en localStorage
  useEffect(() => {
    try {
      if (activePeriodoId) {
        localStorage.setItem(STORAGE_KEY_PERIODO, activePeriodoId);
      } else {
        localStorage.removeItem(STORAGE_KEY_PERIODO);
      }
    } catch {
      // localStorage no disponible
    }
  }, [activePeriodoId]);

  // Resetear el tema activo cuando cambia el grupo (NO resetear activePeriodoId)
  const setActiveGroupId = useCallback((groupId) => {
    setActiveGroupIdState(groupId);
    setActiveTopicId(null);
  }, []);

  const value = {
    activeGroupId,
    setActiveGroupId,
    activeTopicId,
    setActiveTopicId,
    activePeriodoId,
    setActivePeriodoId
  };

  return (
    <AppContext.Provider value={value}>
      {children}
    </AppContext.Provider>
  );
}

AppProvider.propTypes = {
  children: PropTypes.node.isRequired
};

/**
 * Hook para acceder al contexto de la aplicación.
 * @returns {{ activeGroupId: string|null, setActiveGroupId: Function, activeTopicId: string|null, setActiveTopicId: Function, activePeriodoId: string, setActivePeriodoId: Function }}
 */
export function useAppContext() {
  const context = useContext(AppContext);
  if (!context) {
    throw new Error('useAppContext debe usarse dentro de un AppProvider');
  }
  return context;
}

export default AppContext;
