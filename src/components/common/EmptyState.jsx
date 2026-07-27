import PropTypes from 'prop-types';
import { ClipboardText } from '@phosphor-icons/react';
import styles from './EmptyState.module.css';

/**
 * Placeholder de estado vacío con ícono, mensaje y botón de acción opcional.
 */
export default function EmptyState({
  title,
  message,
  icon: Icon = ClipboardText,
  action,
  className = '',
}) {
  return (
    <div className={`${styles.emptyState} ${className}`} role="status">
      <div className={styles.icon} aria-hidden="true">
        <Icon size={32} weight="regular" />
      </div>
      {title && <h3 className={styles.title}>{title}</h3>}
      {message && <p className={styles.message}>{message}</p>}
      {action && <div className={styles.action}>{action}</div>}
    </div>
  );
}

EmptyState.propTypes = {
  title: PropTypes.string,
  message: PropTypes.string,
  icon: PropTypes.elementType,
  action: PropTypes.node,
  className: PropTypes.string,
};
