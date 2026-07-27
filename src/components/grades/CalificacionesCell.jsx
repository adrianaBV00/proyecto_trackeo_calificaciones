import { useState, useRef, useCallback, useEffect } from 'react';
import PropTypes from 'prop-types';
import { getColorForValue, isValidGradeValue, getAccessibilityIndicator } from '../../services/calificacionesSpreadsheetService.js';
import styles from './CalificacionesCell.module.css';

/**
 * Celda individual del spreadsheet de calificaciones.
 * Accesibilidad por teclado:
 * - autoEdit=true → se abre en edición al montar (post-save auto-advance)
 * - Escribir un dígito (0-9 o .) en modo lectura → abre edición con ese carácter
 * - Enter en edición → guarda + emite keyDown para que el hook avance
 * - Tab/Shift+Tab → guarda + emite para mover horizontalmente
 * - Flechas en modo lectura → emite al hook para navegar
 * - Escape → cancela edición
 * - Click → abre edición
 */
export default function CalificacionesCell({
  studentId,
  evaluationId,
  temaId,
  value,
  umbrales,
  onSave,
  isSaving = false,
  autoEdit = false,
  onKeyDown: onKeyDownProp,
  cellRef,
}) {
  const [isEditing, setIsEditing] = useState(false);
  const [inputValue, setInputValue] = useState('');
  const [hasError, setHasError] = useState(false);
  const inputRef = useRef(null);
  const errorTimerRef = useRef(null);
  // Track whether we already handled this autoEdit=true to prevent loops
  const autoEditHandledRef = useRef(false);

  const color = getColorForValue(value, umbrales);
  const colorClassMap = {
    verde: styles.celdaVerde,
    amarillo: styles.celdaAmarillo,
    rojo: styles.celdaRojo,
    neutro: styles.celdaNeutro,
  };

  // ─── Activate editing ───────────────────────────────────────────────────────
  const activateEditing = useCallback((initialChar) => {
    if (isSaving) return;
    setIsEditing(true);
    if (initialChar !== undefined) {
      setInputValue(initialChar);
    } else {
      setInputValue(value != null ? String(value) : '');
    }
    setHasError(false);
  }, [isSaving, value]);

  // Auto-edit: only fire once per autoEdit=true transition
  useEffect(() => {
    if (autoEdit && !isEditing && !isSaving && !autoEditHandledRef.current) {
      autoEditHandledRef.current = true;
      activateEditing();
    }
    if (!autoEdit) {
      autoEditHandledRef.current = false;
    }
  }, [autoEdit, isEditing, isSaving, activateEditing]);

  // Focus input when entering edit mode
  useEffect(() => {
    if (isEditing && inputRef.current) {
      inputRef.current.focus();
      inputRef.current.select();
    }
  }, [isEditing]);

  // Cleanup timer
  useEffect(() => {
    return () => { if (errorTimerRef.current) clearTimeout(errorTimerRef.current); };
  }, []);

  // ─── Input handlers ─────────────────────────────────────────────────────────
  const handleChange = useCallback((e) => {
    setInputValue(e.target.value);
    if (hasError) { setHasError(false); if (errorTimerRef.current) { clearTimeout(errorTimerRef.current); errorTimerRef.current = null; } }
  }, [hasError]);

  const handleSave = useCallback(() => {
    const trimmed = inputValue.trim();
    if (trimmed === '') { setIsEditing(false); return; }
    const parsed = parseFloat(trimmed);
    if (!isValidGradeValue(parsed)) {
      setHasError(true);
      errorTimerRef.current = setTimeout(() => { setHasError(false); errorTimerRef.current = null; }, 2000);
      return;
    }
    setIsEditing(false);
    onSave(studentId, evaluationId, temaId, parsed);
  }, [inputValue, onSave, studentId, evaluationId, temaId]);

  // Keyboard in EDIT mode
  const handleEditKeyDown = useCallback((e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      handleSave();
      if (onKeyDownProp) onKeyDownProp(e);
    } else if (e.key === 'Tab') {
      e.preventDefault();
      handleSave();
      if (onKeyDownProp) onKeyDownProp(e);
    } else if (e.key === 'Escape') {
      e.preventDefault();
      setIsEditing(false);
      setHasError(false);
    }
  }, [handleSave, onKeyDownProp]);

  const handleBlur = useCallback(() => { handleSave(); }, [handleSave]);

  // Keyboard in READ mode
  const handleReadKeyDown = useCallback((e) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Tab'].includes(e.key)) {
      if (onKeyDownProp) onKeyDownProp(e);
      return;
    }
    if (e.key === 'Enter') {
      e.preventDefault();
      activateEditing();
      return;
    }
    // Typing a digit or dot starts editing with that character
    if (/^[0-9.]$/.test(e.key)) {
      e.preventDefault();
      activateEditing(e.key);
    }
  }, [onKeyDownProp, activateEditing]);

  // Click
  const handleClick = useCallback(() => { activateEditing(); }, [activateEditing]);

  // ─── Render ─────────────────────────────────────────────────────────────────
  const celdaClasses = [
    styles.celda,
    value != null ? colorClassMap[color] : styles.celdaEmpty,
    isSaving ? styles.saving : '',
  ].filter(Boolean).join(' ');

  // Edit mode
  if (isEditing) {
    return (
      <div className={`${styles.celda} ${styles.celdaNeutro}`} ref={cellRef}>
        <input
          ref={inputRef}
          type="number"
          min="0"
          max="10"
          step="0.1"
          className={`${styles.input} ${hasError ? styles.inputError : ''}`}
          value={inputValue}
          onChange={handleChange}
          onKeyDown={handleEditKeyDown}
          onBlur={handleBlur}
          aria-label={`Calificación`}
          aria-invalid={hasError}
        />
      </div>
    );
  }

  // Read mode
  const { label: accessibilityLabel } = getAccessibilityIndicator(color);
  const ariaLabel = value != null
    ? `${value}${accessibilityLabel ? `, ${accessibilityLabel}` : ''}. Clic o Enter para editar.`
    : 'Sin calificación. Clic o escribe un número.';

  return (
    <div
      ref={cellRef}
      className={celdaClasses}
      onClick={handleClick}
      onKeyDown={handleReadKeyDown}
      role="gridcell"
      tabIndex={0}
      aria-label={ariaLabel}
    >
      <span className={styles.valor}>
        {value != null ? value : '+'}
      </span>
      {isSaving && (
        <div className={styles.savingOverlay}>
          <div className={styles.spinner} aria-label="Guardando" />
        </div>
      )}
    </div>
  );
}

CalificacionesCell.propTypes = {
  studentId: PropTypes.string.isRequired,
  evaluationId: PropTypes.string.isRequired,
  temaId: PropTypes.string.isRequired,
  value: PropTypes.number,
  umbrales: PropTypes.object.isRequired,
  onSave: PropTypes.func.isRequired,
  isSaving: PropTypes.bool,
  autoEdit: PropTypes.bool,
  onKeyDown: PropTypes.func,
  cellRef: PropTypes.oneOfType([PropTypes.func, PropTypes.shape({ current: PropTypes.any })]),
};
