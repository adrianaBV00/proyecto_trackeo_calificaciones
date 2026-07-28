import PropTypes from 'prop-types';
import styles from './BimestreSelector.module.css';

const BIMESTRES_FALLBACK = [
  { id: 1, nombre: 'Bimestre 1' },
  { id: 2, nombre: 'Bimestre 2' },
  { id: 3, nombre: 'Bimestre 3' },
  { id: 4, nombre: 'Bimestre 4' },
  { id: 5, nombre: 'Bimestre 5' },
];

/**
 * Selector de periodo con botones de tab estilo.
 * Renderiza dinámicamente los periodos recibidos vía prop `periodos`.
 * Cuando no se proporcionan periodos o el array está vacío, usa fallback de 5 bimestres.
 * El periodo activo se resalta con el color primario.
 */
export default function BimestreSelector({ value, onChange, disabled, periodos }) {
  const opciones = periodos && periodos.length > 0 ? periodos : BIMESTRES_FALLBACK;

  return (
    <div
      className={styles.container}
      role="group"
      aria-label="Selector de periodo"
    >
      {opciones.map((periodo, index) => (
        <button
          key={periodo.id}
          type="button"
          className={`${styles.btn} ${value === periodo.id ? styles.btnActivo : ''}`}
          onClick={() => onChange(periodo.id)}
          disabled={disabled}
          aria-pressed={value === periodo.id}
          aria-label={periodo.nombre}
        >
          <span className={styles.bimestreNumero}>{index + 1}</span>
          <span className={styles.bimestreLabel}>{periodo.nombre}</span>
        </button>
      ))}
    </div>
  );
}

BimestreSelector.propTypes = {
  value: PropTypes.oneOfType([PropTypes.number, PropTypes.string]),
  onChange: PropTypes.func.isRequired,
  disabled: PropTypes.bool,
  periodos: PropTypes.arrayOf(
    PropTypes.shape({
      id: PropTypes.oneOfType([PropTypes.number, PropTypes.string]).isRequired,
      nombre: PropTypes.string.isRequired,
    })
  ),
};

BimestreSelector.defaultProps = {
  disabled: false,
  periodos: null,
  value: null,
};
