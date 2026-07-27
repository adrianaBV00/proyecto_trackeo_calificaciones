import PropTypes from 'prop-types';
import styles from './BimestreSelector.module.css';

const BIMESTRES = [1, 2, 3, 4, 5];

/**
 * Selector de bimestre (1-5) con botones de tab estilo.
 * El bimestre activo se resalta con el color primario.
 */
export default function BimestreSelector({ value, onChange, disabled }) {
  return (
    <div
      className={styles.container}
      role="group"
      aria-label="Selector de bimestre"
    >
      {BIMESTRES.map((num) => (
        <button
          key={num}
          type="button"
          className={`${styles.btn} ${value === num ? styles.btnActivo : ''}`}
          onClick={() => onChange(num)}
          disabled={disabled}
          aria-pressed={value === num}
          aria-label={`Bimestre ${num}`}
        >
          <span className={styles.bimestreNumero}>{num}</span>
          <span className={styles.bimestreLabel}>Bimestre</span>
        </button>
      ))}
    </div>
  );
}

BimestreSelector.propTypes = {
  value: PropTypes.number.isRequired,
  onChange: PropTypes.func.isRequired,
  disabled: PropTypes.bool,
};

BimestreSelector.defaultProps = {
  disabled: false,
};
