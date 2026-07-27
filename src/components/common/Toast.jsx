import { useEffect, useState, useCallback } from 'react';
import PropTypes from 'prop-types';
import { CheckCircle, Warning, XCircle, X } from '@phosphor-icons/react';
import styles from './Toast.module.css';

const VARIANT_ICONS = {
  success: CheckCircle,
  warning: Warning,
  error: XCircle,
};

const VARIANT_LABELS = {
  success: 'Éxito',
  warning: 'Alerta',
  error: 'Error',
};

/**
 * Notificación toast con variantes: success (éxito), warning (alerta), error (peligro).
 * Auto-dismiss configurable.
 */
export function Toast({
  message,
  variant = 'success',
  duration = 4000,
  onDismiss,
}) {
  const [exiting, setExiting] = useState(false);
  const IconComponent = VARIANT_ICONS[variant];

  const handleDismiss = useCallback(() => {
    setExiting(true);
    setTimeout(() => {
      onDismiss?.();
    }, 250);
  }, [onDismiss]);

  useEffect(() => {
    if (duration > 0) {
      const timer = setTimeout(handleDismiss, duration);
      return () => clearTimeout(timer);
    }
  }, [duration, handleDismiss]);

  return (
    <div
      className={`${styles.toast} ${styles[variant]} ${exiting ? styles.exiting : ''}`}
      role="alert"
      aria-live="assertive"
      aria-label={`${VARIANT_LABELS[variant]}: ${message}`}
    >
      <span className={styles.icon} aria-hidden="true">
        <IconComponent size={22} weight="fill" />
      </span>
      <span className={styles.message}>{message}</span>
      <button
        className={styles.closeButton}
        onClick={handleDismiss}
        aria-label="Cerrar notificación"
        type="button"
      >
        <X size={18} weight="bold" />
      </button>
    </div>
  );
}

Toast.propTypes = {
  message: PropTypes.string.isRequired,
  variant: PropTypes.oneOf(['success', 'warning', 'error']),
  duration: PropTypes.number,
  onDismiss: PropTypes.func,
};

/**
 * Contenedor para múltiples toasts.
 */
export function ToastContainer({ toasts, onDismiss }) {
  return (
    <div className={styles.toastContainer} aria-label="Notificaciones">
      {toasts.map((toast) => (
        <Toast
          key={toast.id}
          message={toast.message}
          variant={toast.variant}
          duration={toast.duration}
          onDismiss={() => onDismiss(toast.id)}
        />
      ))}
    </div>
  );
}

ToastContainer.propTypes = {
  toasts: PropTypes.arrayOf(
    PropTypes.shape({
      id: PropTypes.oneOfType([PropTypes.string, PropTypes.number]).isRequired,
      message: PropTypes.string.isRequired,
      variant: PropTypes.oneOf(['success', 'warning', 'error']),
      duration: PropTypes.number,
    })
  ).isRequired,
  onDismiss: PropTypes.func.isRequired,
};

export default Toast;
