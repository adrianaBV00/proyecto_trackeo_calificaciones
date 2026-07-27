import PropTypes from 'prop-types';
import { CheckCircle } from '@phosphor-icons/react';
import styles from './CoberturaResumen.module.css';

/**
 * Muestra el porcentaje de cobertura curricular con barra de progreso.
 * Indica cuántos aprendizajes esperados se han trabajado respecto al total.
 */
export default function CoberturaResumen({ cobertura }) {
  const { trabajados = 0, total = 0, porcentaje = 0 } = cobertura || {};

  const getStatusClass = () => {
    if (porcentaje >= 75) return styles.statusExcelente;
    if (porcentaje >= 50) return styles.statusBueno;
    if (porcentaje >= 25) return styles.statusRegular;
    return styles.statusBajo;
  };

  return (
    <div className={styles.container} aria-label={`Cobertura curricular: ${porcentaje}%`}>
      <div className={styles.header}>
        <CheckCircle size={20} weight="regular" className={styles.icon} aria-hidden="true" />
        <span className={styles.label}>Cobertura Curricular</span>
      </div>

      <div className={styles.progressContainer}>
        <div className={styles.progressBar}>
          <div
            className={`${styles.progressFill} ${getStatusClass()}`}
            style={{ width: `${Math.min(porcentaje, 100)}%` }}
            role="progressbar"
            aria-valuenow={porcentaje}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label={`${porcentaje}% de cobertura`}
          />
        </div>
        <span className={styles.porcentaje}>{porcentaje}%</span>
      </div>

      <p className={styles.fraction}>
        {trabajados} de {total} aprendizajes trabajados
      </p>
    </div>
  );
}

CoberturaResumen.propTypes = {
  cobertura: PropTypes.shape({
    trabajados: PropTypes.number.isRequired,
    total: PropTypes.number.isRequired,
    porcentaje: PropTypes.number.isRequired,
  }).isRequired,
};
