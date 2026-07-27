import PropTypes from 'prop-types';
import { Warning, CheckCircle, Info } from '@phosphor-icons/react';
import styles from './WeightingIndicator.module.css';

/**
 * Indicador visual de la suma de ponderaciones de evaluaciones.
 * - Verde (Éxito): suma = 100%
 * - Alerta (Amarillo): suma < 100% (informativo)
 * - Peligro (Rojo): suma > 100% (excedente)
 */
export default function WeightingIndicator({ weightSum, evaluationCount }) {
  if (evaluationCount === 0) {
    return null;
  }

  // Si ninguna evaluación tiene ponderación (weightSum es 0 y hay evaluaciones)
  if (weightSum === 0) {
    return (
      <div className={`${styles.indicator} ${styles.info}`} role="status" aria-live="polite">
        <Info size={18} weight="regular" aria-hidden="true" />
        <span className={styles.text}>
          Promedio simple (sin ponderaciones asignadas)
        </span>
      </div>
    );
  }

  const isExact = weightSum === 100;
  const isOver = weightSum > 100;
  const isUnder = weightSum < 100;

  let variant = '';
  let icon = null;
  let message = '';

  if (isExact) {
    variant = styles.success;
    icon = <CheckCircle size={18} weight="fill" aria-hidden="true" />;
    message = 'Ponderaciones completas: 100%';
  } else if (isOver) {
    variant = styles.danger;
    icon = <Warning size={18} weight="fill" aria-hidden="true" />;
    message = `Excedente: la suma de ponderaciones es ${weightSum}% (excede por ${weightSum - 100}%)`;
  } else if (isUnder) {
    variant = styles.warning;
    icon = <Info size={18} weight="regular" aria-hidden="true" />;
    message = `Ponderaciones parciales: ${weightSum}% asignado (${100 - weightSum}% restante)`;
  }

  return (
    <div className={`${styles.indicator} ${variant}`} role="status" aria-live="polite">
      {icon}
      <div className={styles.content}>
        <span className={styles.text}>{message}</span>
        <div className={styles.progressBar}>
          <div
            className={styles.progressFill}
            style={{ width: `${Math.min(weightSum, 100)}%` }}
            aria-hidden="true"
          />
        </div>
      </div>
    </div>
  );
}

WeightingIndicator.propTypes = {
  weightSum: PropTypes.number.isRequired,
  evaluationCount: PropTypes.number.isRequired,
};
