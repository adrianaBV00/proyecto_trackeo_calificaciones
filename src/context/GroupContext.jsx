import { createContext, useContext } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import PropTypes from 'prop-types';
import { db } from '../data/db.js';
import { useAppContext } from './AppContext.jsx';

const GroupContext = createContext(null);

/**
 * Provider que expone datos reactivos del grupo activo.
 * Usa useLiveQuery de Dexie para actualización automática
 * cuando los datos cambian en IndexedDB.
 */
export function GroupProvider({ children }) {
  const { activeGroupId } = useAppContext();

  const group = useLiveQuery(
    () => activeGroupId ? db.grupos.get(activeGroupId) : null,
    [activeGroupId],
    null
  );

  const students = useLiveQuery(
    () => activeGroupId
      ? db.estudiantes
          .where('grupoId')
          .equals(activeGroupId)
          .and(s => s.activo === true)
          .toArray()
          .then(list => list.sort((a, b) => a.numeroDeLista - b.numeroDeLista))
      : [],
    [activeGroupId],
    []
  );

  const topics = useLiveQuery(
    () => activeGroupId
      ? db.temas.where('grupoId').equals(activeGroupId).toArray()
      : [],
    [activeGroupId],
    []
  );

  const value = {
    group: group || null,
    students: students || [],
    topics: topics || []
  };

  return (
    <GroupContext.Provider value={value}>
      {children}
    </GroupContext.Provider>
  );
}

GroupProvider.propTypes = {
  children: PropTypes.node.isRequired
};

/**
 * Hook para acceder al contexto del grupo activo.
 * @returns {{ group: Object|null, students: Array, topics: Array }}
 */
export function useGroupContext() {
  const context = useContext(GroupContext);
  if (!context) {
    throw new Error('useGroupContext debe usarse dentro de un GroupProvider');
  }
  return context;
}

export default GroupContext;
