import PropTypes from 'prop-types';
import styles from './ColumnProgressIndicator.module.css';

/**
 * Indicador de progreso de captura para el header de una columna de evaluación.
 * Muestra "N/M" donde N es la cantidad de calificaciones capturadas y M el total de estudiantes.
 * Aplica un estilo diferenciado cuando la columna está completa (N === M).
 *
 * @param {{ captured: number, total: number }} props
 */
export default function ColumnProgressIndicator({ captured, total }) {
  const isComplete = total > 0 && captured === total;

  return (
    <span
      className={`${styles.indicator} ${isComplete ? styles.complete : ''}`}
      aria-label={`${captured} de ${total} calificaciones capturadas${isComplete ? ', columna completa' : ''}`}
    >
      {captured}/{total}
    </span>
  );
}

ColumnProgressIndicator.propTypes = {
  captured: PropTypes.number.isRequired,
  total: PropTypes.number.isRequired,
};
