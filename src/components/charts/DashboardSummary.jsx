import PropTypes from 'prop-types';
import { ChartBar, Users } from '@phosphor-icons/react';
import styles from './DashboardSummary.module.css';

/**
 * Tarjeta de resumen del dashboard.
 * Muestra el promedio general del grupo y el total de estudiantes
 * en dos tarjetas compactas con ícono.
 *
 * @param {number|null} average - Promedio general del grupo (0-10)
 * @param {number} studentCount - Número total de estudiantes activos
 */
export default function DashboardSummary({ average, studentCount }) {
  const displayAverage = average !== null && average !== undefined
    ? average.toFixed(1)
    : 'N/A';

  return (
    <div className={styles.container}>
      {/* Promedio general */}
      <div className={styles.summaryCard}>
        <div className={`${styles.summaryIcon} ${styles.summaryIconPrimario}`}>
          <ChartBar size={24} weight="regular" />
        </div>
        <p className={styles.summaryValue}>{displayAverage}</p>
        <p className={styles.summaryLabel}>Promedio general</p>
      </div>

      {/* Total de estudiantes */}
      <div className={styles.summaryCard}>
        <div className={`${styles.summaryIcon} ${styles.summaryIconAcento}`}>
          <Users size={24} weight="regular" />
        </div>
        <p className={styles.summaryValue}>{studentCount}</p>
        <p className={styles.summaryLabel}>Estudiantes</p>
      </div>
    </div>
  );
}

DashboardSummary.propTypes = {
  average: PropTypes.number,
  studentCount: PropTypes.number.isRequired,
};
