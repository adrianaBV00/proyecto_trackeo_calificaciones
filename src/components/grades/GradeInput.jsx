import { useState, useEffect, useRef, useCallback } from 'react';
import PropTypes from 'prop-types';
import { CheckCircle, WarningCircle } from '@phosphor-icons/react';
import { LIMITS } from '../../data/constants.js';
import { BAPIndicator } from '../bap';
import styles from './GradeInput.module.css';

/**
 * Campo individual de calificación con validación inline,
 * confirmación visual (checkmark 2s) y auto-avance de foco.
 */
export default function GradeInput({
  studentId,
  studentName,
  studentNumber,
  existingGrade,
  onGradeSubmit,
  onFocusNext,
  inputRef,
  disabled = false,
  bapActivas = 0,
  onBAPClick,
}) {
  const [value, setValue] = useState(existingGrade != null ? String(existingGrade) : '');
  const [error, setError] = useState('');
  const [showConfirmation, setShowConfirmation] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const confirmTimerRef = useRef(null);

  // Sync external existingGrade updates
  useEffect(() => {
    if (existingGrade != null && !showConfirmation) {
      setValue(String(existingGrade));
    }
  }, [existingGrade, showConfirmation]);

  // Clean up timer on unmount
  useEffect(() => {
    return () => {
      if (confirmTimerRef.current) {
        clearTimeout(confirmTimerRef.current);
      }
    };
  }, []);

  const validate = useCallback((val) => {
    if (val === '') {
      return 'Se requiere un número entre 0 y 10';
    }

    const num = Number(val);

    if (isNaN(num) || val.trim() === '') {
      return 'Se requiere un número entre 0 y 10';
    }

    if (num < LIMITS.MIN_GRADE || num > LIMITS.MAX_GRADE) {
      return 'Se requiere un número entre 0 y 10';
    }

    return '';
  }, []);

  function handleChange(e) {
    const newValue = e.target.value;
    setValue(newValue);

    // Clear error when typing
    if (error) {
      const validationError = validate(newValue);
      if (!validationError) {
        setError('');
      }
    }
  }

  async function handleKeyDown(e) {
    if (e.key === 'Enter') {
      e.preventDefault();
      await submitGrade();
    }
  }

  async function handleBlur() {
    if (value !== '' && value !== String(existingGrade)) {
      await submitGrade();
    }
  }

  async function submitGrade() {
    const validationError = validate(value);
    if (validationError) {
      setError(validationError);
      return;
    }

    setError('');
    setIsSubmitting(true);

    try {
      const numericValue = parseFloat(value);
      await onGradeSubmit(studentId, numericValue);

      // Show confirmation for 2 seconds
      setShowConfirmation(true);
      confirmTimerRef.current = setTimeout(() => {
        setShowConfirmation(false);
        // Auto-advance to next student
        if (onFocusNext) {
          onFocusNext();
        }
      }, LIMITS.CONFIRMATION_DISPLAY_MS);
    } catch (err) {
      setError(err.message || 'Error al guardar la calificación');
    } finally {
      setIsSubmitting(false);
    }
  }

  const hasExisting = existingGrade != null;

  return (
    <div className={`${styles.row} ${showConfirmation ? styles.confirmed : ''}`}>
      <div className={styles.studentInfo}>
        <span className={styles.studentNumber}>{studentNumber}</span>
        <span className={styles.studentName}>
          {studentName}
          <BAPIndicator
            tieneBAP={bapActivas > 0}
            totalActivas={bapActivas}
            onClick={onBAPClick}
          />
        </span>
        {hasExisting && !showConfirmation && (
          <span className={styles.existingBadge} title="Calificación existente">
            Actual: {existingGrade}
          </span>
        )}
      </div>

      <div className={styles.inputWrapper}>
        <input
          ref={inputRef}
          type="number"
          inputMode="decimal"
          min={LIMITS.MIN_GRADE}
          max={LIMITS.MAX_GRADE}
          step="0.1"
          value={value}
          onChange={handleChange}
          onKeyDown={handleKeyDown}
          onBlur={handleBlur}
          disabled={disabled || isSubmitting}
          className={`${styles.gradeInput} ${error ? styles.inputError : ''} ${showConfirmation ? styles.inputSuccess : ''}`}
          placeholder="0-10"
          aria-label={`Calificación de ${studentName}`}
          aria-invalid={!!error}
          aria-describedby={error ? `error-${studentId}` : undefined}
        />

        {showConfirmation && (
          <span className={styles.confirmIcon} aria-label="Calificación guardada">
            <CheckCircle size={22} weight="fill" />
          </span>
        )}
      </div>

      {error && (
        <span id={`error-${studentId}`} className={styles.errorMessage} role="alert">
          <WarningCircle size={14} weight="fill" aria-hidden="true" />
          {error}
        </span>
      )}
    </div>
  );
}

GradeInput.propTypes = {
  studentId: PropTypes.string.isRequired,
  studentName: PropTypes.string.isRequired,
  studentNumber: PropTypes.number.isRequired,
  existingGrade: PropTypes.number,
  onGradeSubmit: PropTypes.func.isRequired,
  onFocusNext: PropTypes.func,
  inputRef: PropTypes.oneOfType([PropTypes.func, PropTypes.object]),
  disabled: PropTypes.bool,
  /** Cantidad de etiquetas BAP activas del estudiante */
  bapActivas: PropTypes.number,
  /** Callback al hacer clic en el indicador BAP */
  onBAPClick: PropTypes.func,
};
