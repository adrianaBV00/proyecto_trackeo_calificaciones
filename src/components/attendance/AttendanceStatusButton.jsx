import PropTypes from 'prop-types';
import { Check, X, Clock } from '@phosphor-icons/react';
import { ATTENDANCE_STATUS } from '../../data/constants.js';
import styles from './AttendanceStatusButton.module.css';

/**
 * Botón de estado de asistencia individual.
 * Muestra icono + texto con color según estado.
 * Se resalta cuando está activo (seleccionado).
 */
export default function AttendanceStatusButton({ status, isActive, onClick, disabled = false }) {
  const config = {
    [ATTENDANCE_STATUS.PRESENTE]: {
      label: 'Presente',
      Icon: Check,
      className: styles.presente,
    },
    [ATTENDANCE_STATUS.AUSENTE]: {
      label: 'Ausente',
      Icon: X,
      className: styles.ausente,
    },
    [ATTENDANCE_STATUS.RETARDO]: {
      label: 'Retardo',
      Icon: Clock,
      className: styles.retardo,
    },
  };

  const { label, Icon, className } = config[status] || config[ATTENDANCE_STATUS.PRESENTE];

  return (
    <button
      type="button"
      className={`${styles.button} ${className} ${isActive ? styles.active : ''}`}
      onClick={() => onClick(status)}
      disabled={disabled}
      aria-label={label}
      aria-pressed={isActive}
    >
      <Icon size={16} weight="bold" aria-hidden="true" />
      <span className={styles.label}>{label}</span>
    </button>
  );
}

AttendanceStatusButton.propTypes = {
  status: PropTypes.oneOf(Object.values(ATTENDANCE_STATUS)).isRequired,
  isActive: PropTypes.bool.isRequired,
  onClick: PropTypes.func.isRequired,
  disabled: PropTypes.bool,
};
