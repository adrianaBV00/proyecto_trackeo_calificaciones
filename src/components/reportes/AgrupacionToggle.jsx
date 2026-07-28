import { useState, useCallback } from 'react';
import PropTypes from 'prop-types';
import styles from './AgrupacionToggle.module.css';

/**
 * Toggle para alternar vista individual vs agrupada en reportes.
 * Validates: Requirements 8.1, 8.4
 *
 * @param {Object} props
 * @param {boolean} props.activo - Estado del toggle
 * @param {Function} props.onChange - Callback al cambiar
 * @param {boolean} props.disabled - Deshabilitado si no hay agrupaciones
 * @param {string} [props.tooltip] - Mensaje de tooltip cuando disabled
 */
export default function AgrupacionToggle({ activo, onChange, disabled, tooltip }) {
  const [showTooltip, setShowTooltip] = useState(false);

  const defaultTooltip = 'Configure agrupaciones en el Centro de Configuración';
  const tooltipText = tooltip || defaultTooltip;

  const handleToggle = useCallback(() => {
    if (!disabled) {
      onChange(!activo);
    }
  }, [disabled, activo, onChange]);

  const handleKeyDown = useCallback((e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      handleToggle();
    }
  }, [handleToggle]);

  const handleMouseEnter = useCallback(() => {
    if (disabled) {
      setShowTooltip(true);
    }
  }, [disabled]);

  const handleMouseLeave = useCallback(() => {
    setShowTooltip(false);
  }, []);

  const handleFocus = useCallback(() => {
    if (disabled) {
      setShowTooltip(true);
    }
  }, [disabled]);

  const handleBlur = useCallback(() => {
    setShowTooltip(false);
  }, []);

  return (
    <div
      className={styles.container}
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
      onFocus={handleFocus}
      onBlur={handleBlur}
    >
      <label className={`${styles.label} ${disabled ? styles.labelDisabled : ''}`}>
        <span className={styles.labelText}>Vista por agrupación</span>
        <span
          className={`${styles.track} ${activo ? styles.trackActivo : ''} ${disabled ? styles.trackDisabled : ''}`}
          role="switch"
          aria-checked={activo}
          aria-disabled={disabled}
          aria-label="Vista por agrupación"
          tabIndex={disabled ? -1 : 0}
          onClick={handleToggle}
          onKeyDown={handleKeyDown}
        >
          <span className={`${styles.thumb} ${activo ? styles.thumbActivo : ''}`} />
        </span>
      </label>

      {disabled && showTooltip && (
        <span className={styles.tooltip} role="tooltip">
          {tooltipText}
        </span>
      )}
    </div>
  );
}

AgrupacionToggle.propTypes = {
  activo: PropTypes.bool.isRequired,
  onChange: PropTypes.func.isRequired,
  disabled: PropTypes.bool,
  tooltip: PropTypes.string,
};

AgrupacionToggle.defaultProps = {
  disabled: false,
  tooltip: 'Configure agrupaciones en el Centro de Configuración',
};
