import { useState, useEffect, useCallback, forwardRef, useImperativeHandle, useRef } from 'react';
import PropTypes from 'prop-types';
import styles from './GradeInputCell.module.css';

/**
 * Celda individual de captura de calificación numérica.
 * - Input numérico con step 0.1, min 0, max 10
 * - onKeyDown: Enter/Tab → focus next (auto-advance)
 * - Validación inline (rojo si inválido)
 * - inputMode="decimal" para teclado numérico en mobile
 */
const GradeInputCell = forwardRef(function GradeInputCell({
  value,
  onChange,
  onAdvance,
  studentName,
  hasError,
  errorMessage,
}, ref) {
  const inputRef = useRef(null);
  const [localValue, setLocalValue] = useState(value || '');
  const [touched, setTouched] = useState(false);

  // Expose focus/select to parent via ref
  useImperativeHandle(ref, () => ({
    focus: () => inputRef.current?.focus(),
    select: () => inputRef.current?.select(),
  }));

  // Sync external value changes
  useEffect(() => {
    setLocalValue(value || '');
  }, [value]);

  /** Validate the grade value: 0-10, max 1 decimal. */
  function validate(val) {
    if (val === '' || val === undefined) return null;
    const num = parseFloat(val);
    if (isNaN(num)) return 'Valor inválido';
    if (num < 0) return 'Mínimo 0';
    if (num > 10) return 'Máximo 10';
    if (val.includes('.') && val.split('.')[1].length > 1) return 'Máx 1 decimal';
    return null;
  }

  const handleChange = useCallback((e) => {
    const newValue = e.target.value;
    setLocalValue(newValue);
    setTouched(true);
    const error = validate(newValue);
    onChange(newValue, error);
  }, [onChange]);

  const handleKeyDown = useCallback((e) => {
    if (e.key === 'Enter' || (e.key === 'Tab' && !e.shiftKey)) {
      e.preventDefault();
      if (onAdvance) onAdvance();
    }
  }, [onAdvance]);

  const handleBlur = useCallback(() => {
    setTouched(true);
  }, []);

  const showError = touched && hasError;

  return (
    <div className={styles.cell}>
      <input
        ref={inputRef}
        type="text"
        inputMode="decimal"
        className={`${styles.input} ${showError ? styles.inputError : ''} ${localValue ? styles.inputFilled : ''}`}
        value={localValue}
        onChange={handleChange}
        onKeyDown={handleKeyDown}
        onBlur={handleBlur}
        placeholder="—"
        aria-label={`Calificación de ${studentName}`}
        aria-invalid={!!showError}
        autoComplete="off"
      />
      {showError && errorMessage && (
        <span className={styles.errorMsg} role="alert">{errorMessage}</span>
      )}
    </div>
  );
});

GradeInputCell.displayName = 'GradeInputCell';

GradeInputCell.propTypes = {
  value: PropTypes.string,
  onChange: PropTypes.func.isRequired,
  onAdvance: PropTypes.func,
  studentName: PropTypes.string,
  hasError: PropTypes.bool,
  errorMessage: PropTypes.string,
};

export default GradeInputCell;
