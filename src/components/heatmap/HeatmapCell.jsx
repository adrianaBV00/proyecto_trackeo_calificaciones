import PropTypes from 'prop-types';
import styles from './HeatmapCell.module.css';

/**
 * Celda individual del mapa de calor con color semáforo.
 * Muestra el valor promedio redondeado a 1 decimal y aplica el color correspondiente.
 */
export default function HeatmapCell({ valor, color, isSelected, onClick }) {
  const displayValue = valor !== null && valor !== undefined
    ? valor.toFixed(1)
    : '–';

  return (
    <button
      type="button"
      className={`${styles.cell} ${styles[color]} ${isSelected ? styles.selected : ''}`}
      onClick={onClick}
      aria-label={`Calificación: ${displayValue}`}
      aria-pressed={isSelected}
    >
      {displayValue}
    </button>
  );
}

HeatmapCell.propTypes = {
  valor: PropTypes.number,
  color: PropTypes.oneOf(['verde', 'amarillo', 'rojo', 'gris', 'neutro']).isRequired,
  isSelected: PropTypes.bool,
  onClick: PropTypes.func,
};

HeatmapCell.defaultProps = {
  valor: null,
  isSelected: false,
  onClick: undefined,
};
