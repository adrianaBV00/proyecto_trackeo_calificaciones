import { useMemo } from 'react';
import PropTypes from 'prop-types';
import { CheckCircle, XCircle, Clock } from '@phosphor-icons/react';
import { ATTENDANCE_STATUS } from '../../data/constants.js';
import styles from './StatusCounter.module.css';

/**
 * Muestra los totales en tiempo real de presentes, ausentes y retardos.
 * Se actualiza dentro de 300ms de cada cambio de estado.
 * Badges con colores codificados según estado.
 */
export default function StatusCounter({ estados, total }) {
  const conteo = useMemo(() => {
    const valores = Object.values(estados);
    return {
      presentes: valores.filter((e) => e === ATTENDANCE_STATUS.PRESENTE).length,
      ausentes: valores.filter((e) => e === ATTENDANCE_STATUS.AUSENTE).length,
      retardos: valores.filter((e) => e === ATTENDANCE_STATUS.RETARDO).length,
    };
  }, [estados]);

  return (
    <div className={styles.container} role="status" aria-live="polite" aria-label="Resumen de asistencia">
      <div className={`${styles.badge} ${styles.presente}`}>
        <CheckCircle size={20} weight="bold" aria-hidden="true" />
        <span className={styles.label}>Presentes</span>
        <span className={styles.count}>{conteo.presentes}/{total}</span>
      </div>
      <div className={`${styles.badge} ${styles.ausente}`}>
        <XCircle size={20} weight="bold" aria-hidden="true" />
        <span className={styles.label}>Ausentes</span>
        <span className={styles.count}>{conteo.ausentes}/{total}</span>
      </div>
      <div className={`${styles.badge} ${styles.retardo}`}>
        <Clock size={20} weight="bold" aria-hidden="true" />
        <span className={styles.label}>Retardos</span>
        <span className={styles.count}>{conteo.retardos}/{total}</span>
      </div>
    </div>
  );
}

StatusCounter.propTypes = {
  /** Mapa de estados: { [estudianteId]: 'presente' | 'ausente' | 'retardo' } */
  estados: PropTypes.objectOf(
    PropTypes.oneOf(Object.values(ATTENDANCE_STATUS))
  ).isRequired,
  /** Total de estudiantes en el grupo */
  total: PropTypes.number.isRequired,
};
