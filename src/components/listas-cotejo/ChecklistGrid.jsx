import { useCallback } from 'react';
import PropTypes from 'prop-types';
import { CheckSquare } from '@phosphor-icons/react';
import styles from './ChecklistGrid.module.css';

/**
 * Grid interactivo de lista de cotejo.
 * Muestra estudiantes como filas e ítems como columnas con checkboxes.
 * Cada checkbox tiene un área táctil mínima de 44×44 píxeles.
 */
export default function ChecklistGrid({
  estudiantes,
  items,
  registros,
  onChange,
}) {
  const handleChange = useCallback((estudianteId, itemIndex, checked) => {
    onChange(estudianteId, itemIndex, checked);
  }, [onChange]);

  if (!estudiantes || estudiantes.length === 0) {
    return (
      <div className={styles.emptyState}>
        <CheckSquare size={32} weight="regular" className={styles.emptyIcon} />
        <p className={styles.emptyText}>No hay estudiantes para mostrar.</p>
      </div>
    );
  }

  if (!items || items.length === 0) {
    return (
      <div className={styles.emptyState}>
        <CheckSquare size={32} weight="regular" className={styles.emptyIcon} />
        <p className={styles.emptyText}>No hay ítems en esta lista de cotejo.</p>
      </div>
    );
  }

  return (
    <div className={styles.container}>
      <div className={styles.tableWrapper}>
        <table className={styles.table} role="grid" aria-label="Lista de cotejo">
          <thead>
            <tr>
              <th className={styles.headerStudent}>Estudiante</th>
              {items.map((item, index) => (
                <th key={index} className={styles.headerItem} title={item}>
                  <span className={styles.headerItemText}>{item}</span>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {estudiantes.map((estudiante) => {
              const estudianteRegistros = registros[estudiante.id] || [];
              return (
                <tr key={estudiante.id} className={styles.row}>
                  <td className={styles.studentCell}>
                    <span className={styles.studentName}>
                      {estudiante.nombreCompleto}
                    </span>
                  </td>
                  {items.map((item, itemIndex) => {
                    const isChecked = estudianteRegistros[itemIndex] || false;
                    return (
                      <td key={itemIndex} className={styles.checkCell}>
                        <label className={styles.checkLabel}>
                          <input
                            type="checkbox"
                            className={styles.checkInput}
                            checked={isChecked}
                            onChange={(e) =>
                              handleChange(estudiante.id, itemIndex, e.target.checked)
                            }
                            aria-label={`${item} - ${estudiante.nombreCompleto}`}
                          />
                          <span
                            className={`${styles.checkBox} ${isChecked ? styles.checked : ''}`}
                          >
                            {isChecked && (
                              <CheckSquare size={22} weight="fill" />
                            )}
                          </span>
                        </label>
                      </td>
                    );
                  })}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}

ChecklistGrid.propTypes = {
  estudiantes: PropTypes.arrayOf(
    PropTypes.shape({
      id: PropTypes.string.isRequired,
      nombreCompleto: PropTypes.string.isRequired,
    })
  ).isRequired,
  items: PropTypes.arrayOf(PropTypes.string).isRequired,
  registros: PropTypes.objectOf(PropTypes.arrayOf(PropTypes.bool)).isRequired,
  onChange: PropTypes.func.isRequired,
};
