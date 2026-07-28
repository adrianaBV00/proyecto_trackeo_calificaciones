import PropTypes from 'prop-types';
import styles from './LoadingSpinner.module.css';

/**
 * Spinner de carga con tamaño configurable y texto opcional.
 */
export default function LoadingSpinner({
  size = 'medium',
  label = 'Cargando...',
  className = '',
}) {
  return (
    <div
      className={`${styles.container} ${styles.vertical} ${className}`}
      role="status"
      aria-label={label}
    >
      <div className={`${styles.spinner} ${styles[size]}`} aria-hidden="true" />
      {label && <span className={styles.label}>{label}</span>}
    </div>
  );
}

LoadingSpinner.propTypes = {
  size: PropTypes.oneOf(['small', 'medium', 'large']),
  label: PropTypes.string,
  className: PropTypes.string,
};
