import { useEffect } from 'react';
import PropTypes from 'prop-types';
import { ArrowCounterClockwise } from '@phosphor-icons/react';
import styles from './UndoToast.module.css';
import { LIMITS_NUEVOS } from '../../data/constants.js';

/**
 * Toast flotante de deshacer que aparece en la parte inferior central.
 * Se auto-oculta tras la duración configurada (default 5s).
 * Props: visible, message, onUndo, onDismiss
 */
export default function UndoToast({ visible, message, onUndo, onDismiss, duracion = LIMITS_NUEVOS.UNDO_TIMEOUT_MS }) {
  useEffect(() => {
    if (!visible) return;

    const timer = setTimeout(() => {
      onDismiss();
    }, duracion);

    return () => clearTimeout(timer);
  }, [visible, duracion, onDismiss]);

  if (!visible) return null;

  return (
    <div className={styles.toast} role="alert" aria-live="assertive">
      <span className={styles.message}>{message}</span>
      <button
        type="button"
        className={styles.undoButton}
        onClick={onUndo}
        aria-label="Deshacer"
      >
        <ArrowCounterClockwise size={16} weight="bold" aria-hidden="true" />
        <span>Deshacer</span>
      </button>
    </div>
  );
}

UndoToast.propTypes = {
  visible: PropTypes.bool.isRequired,
  message: PropTypes.string.isRequired,
  onUndo: PropTypes.func.isRequired,
  onDismiss: PropTypes.func.isRequired,
  duracion: PropTypes.number,
};
