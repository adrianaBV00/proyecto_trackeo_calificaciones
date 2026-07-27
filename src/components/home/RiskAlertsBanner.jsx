import PropTypes from 'prop-types';
import { Warning, X, UserCircle } from '@phosphor-icons/react';
import styles from './RiskAlertsBanner.module.css';

const TIPO_LABELS = {
  riesgo_academico: 'Riesgo académico',
  ausencia_prolongada: 'Ausencia prolongada',
  tendencia_baja: 'Tendencia descendente',
};

const TIPO_COLORS = {
  riesgo_academico: 'var(--color-peligro)',
  ausencia_prolongada: 'var(--color-alerta)',
  tendencia_baja: 'var(--color-peligro)',
};

/**
 * Banner que muestra alertas de alumnos en riesgo detectados automáticamente.
 * Cada alerta incluye nombre, razón y acción sugerida.
 */
export default function RiskAlertsBanner({ alerts, onDismiss }) {
  if (!alerts || alerts.length === 0) return null;

  return (
    <div className={styles.container} role="region" aria-label="Alertas de alumnos en riesgo">
      <div className={styles.header}>
        <Warning size={20} weight="bold" color="var(--color-peligro)" />
        <h3 className={styles.title}>Alumnos que necesitan atención</h3>
        <span className={styles.badge}>{alerts.length}</span>
      </div>
      <ul className={styles.list}>
        {alerts.map((alert) => (
          <li key={alert.id} className={styles.alertItem}>
            <div className={styles.alertIcon} style={{ borderColor: TIPO_COLORS[alert.tipo] }}>
              <UserCircle size={24} weight="regular" color={TIPO_COLORS[alert.tipo]} />
            </div>
            <div className={styles.alertContent}>
              <span className={styles.alertName}>{alert.studentName}</span>
              <span className={styles.alertType} style={{ color: TIPO_COLORS[alert.tipo] }}>
                {TIPO_LABELS[alert.tipo] || alert.tipo}
              </span>
              <span className={styles.alertReason}>{alert.razon}</span>
              <span className={styles.alertSuggestion}>{alert.sugerencia}</span>
            </div>
            <button
              className={styles.dismissBtn}
              onClick={() => onDismiss(alert.id)}
              aria-label={`Marcar como revisada: ${alert.studentName}`}
              type="button"
            >
              <X size={16} weight="bold" />
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}

RiskAlertsBanner.propTypes = {
  alerts: PropTypes.arrayOf(
    PropTypes.shape({
      id: PropTypes.string.isRequired,
      studentName: PropTypes.string.isRequired,
      tipo: PropTypes.string.isRequired,
      razon: PropTypes.string.isRequired,
      sugerencia: PropTypes.string.isRequired,
    })
  ).isRequired,
  onDismiss: PropTypes.func.isRequired,
};
