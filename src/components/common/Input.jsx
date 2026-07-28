import { useId } from 'react';
import PropTypes from 'prop-types';
import { WarningCircle } from '@phosphor-icons/react';
import styles from './Input.module.css';

/**
 * Campo de texto reutilizable con label, estado de error y texto de ayuda.
 * Área táctil mínima de 44x44px.
 */
export default function Input({
  label,
  type = 'text',
  value,
  onChange,
  placeholder = '',
  error = '',
  helperText = '',
  disabled = false,
  required = false,
  icon: Icon,
  className = '',
  ...props
}) {
  const generatedId = useId();
  const inputId = props.id || generatedId;
  const errorId = `${inputId}-error`;
  const helperId = `${inputId}-helper`;

  const inputClassNames = [
    styles.input,
    error && styles.inputError,
    Icon && styles.hasIcon,
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <div className={`${styles.wrapper} ${className}`}>
      {label && (
        <label htmlFor={inputId} className={styles.label}>
          {label}
          {required && <span aria-hidden="true"> *</span>}
        </label>
      )}
      <div className={styles.inputContainer}>
        {Icon && (
          <span className={styles.iconWrapper} aria-hidden="true">
            <Icon size={20} weight="regular" />
          </span>
        )}
        <input
          id={inputId}
          type={type}
          value={value}
          onChange={onChange}
          placeholder={placeholder}
          disabled={disabled}
          required={required}
          className={inputClassNames}
          aria-invalid={!!error}
          aria-describedby={error ? errorId : helperText ? helperId : undefined}
          {...props}
        />
      </div>
      {error && (
        <span id={errorId} className={styles.errorMessage} role="alert">
          <WarningCircle size={16} weight="fill" aria-hidden="true" />
          {error}
        </span>
      )}
      {!error && helperText && (
        <span id={helperId} className={styles.helperText}>
          {helperText}
        </span>
      )}
    </div>
  );
}

Input.propTypes = {
  label: PropTypes.string,
  type: PropTypes.string,
  value: PropTypes.oneOfType([PropTypes.string, PropTypes.number]),
  onChange: PropTypes.func,
  placeholder: PropTypes.string,
  error: PropTypes.string,
  helperText: PropTypes.string,
  disabled: PropTypes.bool,
  required: PropTypes.bool,
  icon: PropTypes.elementType,
  className: PropTypes.string,
  id: PropTypes.string,
};
