import PropTypes from 'prop-types';
import { CaretUp, CaretDown } from '@phosphor-icons/react';
import styles from './CalificacionesSortControls.module.css';

/**
 * Opciones de ordenamiento con su dirección por defecto
 * al seleccionarse por primera vez.
 */
const SORT_OPTIONS = [
  { field: 'numLista', label: 'N° Lista', defaultDirection: 'asc' },
  { field: 'fecha', label: 'Fecha', defaultDirection: 'desc' },
  { field: 'nombre', label: 'Nombre', defaultDirection: 'asc' },
  { field: 'tareaFinalizada', label: 'Tarea finalizada', defaultDirection: 'desc' },
];

/**
 * Controles de ordenamiento para la vista de calificaciones.
 * Muestra 3 botones: Fecha, Nombre, Tarea finalizada.
 * - Clic en la opción activa alterna asc/desc.
 * - Clic en otra opción la selecciona con su dirección por defecto.
 */
export default function CalificacionesSortControls({ sortConfig, onSortChange }) {
  function handleClick(option) {
    if (sortConfig.field === option.field) {
      // Toggle direction
      onSortChange({
        field: option.field,
        direction: sortConfig.direction === 'asc' ? 'desc' : 'asc',
      });
    } else {
      // Select new option with default direction
      onSortChange({
        field: option.field,
        direction: option.defaultDirection,
      });
    }
  }

  return (
    <div className={styles.container} role="group" aria-label="Ordenar por">
      <span className={styles.label}>Ordenar:</span>
      {SORT_OPTIONS.map((option) => {
        const isActive = sortConfig.field === option.field;
        const DirectionIcon = sortConfig.direction === 'asc' ? CaretUp : CaretDown;

        return (
          <button
            key={option.field}
            type="button"
            className={`${styles.sortButton} ${isActive ? styles.active : ''}`}
            onClick={() => handleClick(option)}
            aria-pressed={isActive}
            aria-label={`Ordenar por ${option.label}${isActive ? `, ${sortConfig.direction === 'asc' ? 'ascendente' : 'descendente'}` : ''}`}
          >
            {option.label}
            {isActive && (
              <span className={styles.directionIcon} aria-hidden="true">
                <DirectionIcon size={16} weight="bold" />
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}

CalificacionesSortControls.propTypes = {
  sortConfig: PropTypes.shape({
    field: PropTypes.oneOf(['numLista', 'fecha', 'nombre', 'tareaFinalizada']).isRequired,
    direction: PropTypes.oneOf(['asc', 'desc']).isRequired,
  }).isRequired,
  onSortChange: PropTypes.func.isRequired,
};
