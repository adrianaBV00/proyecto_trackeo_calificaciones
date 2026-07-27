import PropTypes from 'prop-types';
import { HandHeart } from '@phosphor-icons/react';
import styles from './BAPIndicator.module.css';

/**
 * Indicador visual (ícono 16×16) que aparece junto al nombre de un estudiante
 * con etiqueta BAP activa. No muestra el tipo de barrera hasta interacción.
 */
export default function BAPIndicator({ tieneBAP, totalActivas, onClick }) {
  if (!tieneBAP) return null;

  return (
    <button
      type="button"
      className={styles.indicator}
      onClick={onClick}
      title="Estudiante con BAP activo"
      aria-label={`Estudiante con ${totalActivas} barrera${totalActivas > 1 ? 's' : ''} para el aprendizaje`}
    >
      <HandHeart size={16} weight="fill" className={styles.icon} />
    </button>
  );
}

BAPIndicator.propTypes = {
  /** Si el estudiante tiene al menos una etiqueta BAP activa */
  tieneBAP: PropTypes.bool.isRequired,
  /** Cantidad de etiquetas BAP activas */
  totalActivas: PropTypes.number,
  /** Callback al hacer clic para ver detalles */
  onClick: PropTypes.func,
};

BAPIndicator.defaultProps = {
  totalActivas: 0,
  onClick: undefined,
};
