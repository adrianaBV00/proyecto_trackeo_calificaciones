import PropTypes from 'prop-types';
import styles from './PeriodoSelector.module.css';

const PERIODOS = [
  { id: '', label: 'Todos' },
  { id: 'trimestre_1', label: 'Trimestre 1' },
  { id: 'trimestre_2', label: 'Trimestre 2' },
  { id: 'trimestre_3', label: 'Trimestre 3' },
];

/**
 * Selector de periodo activo con chips/pills.
 * Muestra opciones "Todos", "Trimestre 1", "Trimestre 2", "Trimestre 3".
 * El periodo activo se resalta con el color de acento.
 */
export default function PeriodoSelector({ activePeriodoId, onChange }) {
  return (
    <div className={styles.container} role="group" aria-label="Selector de periodo">
      {PERIODOS.map((periodo) => {
        const isActive = activePeriodoId === periodo.id;
        return (
          <button
            key={periodo.id}
            type="button"
            className={`${styles.chip} ${isActive ? styles.active : ''}`}
            onClick={() => onChange(periodo.id)}
            aria-pressed={isActive}
          >
            {periodo.label}
          </button>
        );
      })}
    </div>
  );
}

PeriodoSelector.propTypes = {
  activePeriodoId: PropTypes.string.isRequired,
  onChange: PropTypes.func.isRequired,
};
