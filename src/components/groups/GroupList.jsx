import { useState, useEffect } from 'react';
import PropTypes from 'prop-types';
import { PencilSimple, Trash, Users } from '@phosphor-icons/react';
import { Card, Button } from '../common';
import { getStudentCount } from '../../services';
import styles from './GroupList.module.css';

/**
 * Lista de grupos con nombre, grado y conteo de estudiantes.
 * Acciones de editar, eliminar y seleccionar (ver estudiantes) por grupo.
 */
export default function GroupList({ groups, onEdit, onDelete, onSelect }) {
  const [studentCounts, setStudentCounts] = useState({});

  useEffect(() => {
    async function loadCounts() {
      const counts = {};
      for (const group of groups) {
        try {
          counts[group.id] = await getStudentCount(group.id);
        } catch {
          counts[group.id] = 0;
        }
      }
      setStudentCounts(counts);
    }

    if (groups.length > 0) {
      loadCounts();
    }
  }, [groups]);

  return (
    <div className={styles.list} role="list" aria-label="Lista de grupos">
      {groups.map((group) => (
        <Card key={group.id} className={styles.groupCard}>
          <button
            type="button"
            className={styles.groupInfoButton}
            onClick={() => onSelect && onSelect(group)}
            aria-label={`Ver estudiantes de ${group.nombre}`}
          >
            <div className={styles.groupHeader}>
              <h3 className={styles.groupName}>{group.nombre}</h3>
              <span className={styles.gradoBadge}>{group.grado}</span>
            </div>
            <div className={styles.studentCount}>
              <Users size={18} weight="regular" aria-hidden="true" />
              <span>
                {studentCounts[group.id] ?? 0}{' '}
                {studentCounts[group.id] === 1 ? 'estudiante' : 'estudiantes'}
              </span>
            </div>
          </button>
          <div className={styles.actions}>
            <Button
              variant="secondary"
              size="small"
              onClick={() => onEdit(group)}
              icon={PencilSimple}
              aria-label={`Editar grupo ${group.nombre}`}
            >
              Editar
            </Button>
            <Button
              variant="danger"
              size="small"
              onClick={() => onDelete(group, studentCounts[group.id] ?? 0)}
              icon={Trash}
              aria-label={`Eliminar grupo ${group.nombre}`}
            >
              Eliminar
            </Button>
          </div>
        </Card>
      ))}
    </div>
  );
}

GroupList.propTypes = {
  groups: PropTypes.arrayOf(
    PropTypes.shape({
      id: PropTypes.string.isRequired,
      nombre: PropTypes.string.isRequired,
      grado: PropTypes.string.isRequired,
    })
  ).isRequired,
  onEdit: PropTypes.func.isRequired,
  onDelete: PropTypes.func.isRequired,
  onSelect: PropTypes.func,
};
