import PropTypes from 'prop-types';
import { Lightning } from '@phosphor-icons/react';
import styles from './QuickCaptureToggle.module.css';

/**
 * Toggle visual para activar/desactivar el modo de captura rápida.
 * Componente presentacional controlado por props.
 * La persistencia en localStorage se maneja en el componente padre.
 *
 * @param {{ isActive: boolean, onToggle: function }} props
 */
export default function QuickCaptureToggle({ isActive, onToggle }) {
  function handleClick() {
    onToggle(!isActive);
  }

  return (
    <button
      type="button"
      className={`${styles.toggle} ${isActive ? styles.active : ''}`}
      onClick={handleClick}
      aria-pressed={isActive}
      aria-label={`Captura rápida: ${isActive ? 'activada' : 'desactivada'}`}
    >
      <Lightning
        size={20}
        weight={isActive ? 'fill' : 'regular'}
        className={styles.icon}
        aria-hidden="true"
      />
      <span className={styles.label}>Captura rápida</span>
    </button>
  );
}

QuickCaptureToggle.propTypes = {
  isActive: PropTypes.bool.isRequired,
  onToggle: PropTypes.func.isRequired,
};
