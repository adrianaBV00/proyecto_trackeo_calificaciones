import { useState, useRef, useCallback, useEffect } from 'react';
import PropTypes from 'prop-types';
import { getColorForValue, isValidGradeValue, getAccessibilityIndicator } from '../../services/calificacionesSpreadsheetService.js';
import styles from './CalificacionesCell.module.css';

/**
 * Celda individual del spreadsheet de calificaciones.
 * - Modo lectura: muestra valor numérico con fondo de color según umbrales.
 * - Modo edición: activado con doble clic (o single-click si quickCapture=true).
 * - Guardar con Enter o blur, validar rango antes de guardar.
 * - Indicador de error para valores inválidos (shake + borde rojo).
 * - Indicador visual de guardado en progreso.
 * - Emite eventos de teclado (Enter, Tab, Shift+Tab) al handler onKeyDown para navegación.
 */
export default function CalificacionesCell({
  studentId,
  evaluationId,
  temaId,
  value,
  umbrales,
  onSave,
  isSaving = false,
  onKeyDown: onKeyDownProp,
  cellRef,
}) {
  const [isEditing, setIsEditing] = useState(false);
  const [inputValue, setInputValue] = useState('');
  const [hasError, setHasError] = useState(false);
  const inputRef = useRef(null);
  const errorTimerRef = useRef(null);

  // Determinar color de la celda
  const color = getColorForValue(value, umbrales);

  // Mapa de clase CSS por color
  const colorClassMap = {
    verde: styles.celdaVerde,
    amarillo: styles.celdaAmarillo,
    rojo: styles.celdaRojo,
    neutro: styles.celdaNeutro,
  };

  // Activar modo edición
  const activateEditing = useCallback(() => {
    if (isSaving) return;
    setIsEditing(true);
    setInputValue(value != null ? String(value) : '');
    setHasError(false);
  }, [isSaving, value]);

  // Click handler: siempre activa edición con single-click para facilitar captura
  const handleClick = useCallback(() => {
    activateEditing();
  }, [activateEditing]);

  // Double-click handler: también activa edición (compatibilidad)
  const handleDoubleClick = useCallback(() => {
    activateEditing();
  }, [activateEditing]);

  // Focus y seleccionar texto al entrar en edición
  useEffect(() => {
    if (isEditing && inputRef.current) {
      inputRef.current.focus();
      inputRef.current.select();
    }
  }, [isEditing]);

  // Limpiar timer al desmontar
  useEffect(() => {
    return () => {
      if (errorTimerRef.current) {
        clearTimeout(errorTimerRef.current);
      }
    };
  }, []);

  // Limpiar error al escribir
  const handleChange = useCallback((e) => {
    setInputValue(e.target.value);
    if (hasError) {
      setHasError(false);
      if (errorTimerRef.current) {
        clearTimeout(errorTimerRef.current);
        errorTimerRef.current = null;
      }
    }
  }, [hasError]);

  // Lógica de guardado
  const handleSave = useCallback(() => {
    const trimmed = inputValue.trim();

    // Campo vacío → no guardar, solo salir
    if (trimmed === '') {
      setIsEditing(false);
      return;
    }

    const parsed = parseFloat(trimmed);

    // Validar con la función del servicio
    if (!isValidGradeValue(parsed)) {
      setHasError(true);
      // Limpiar error después de 2 segundos
      errorTimerRef.current = setTimeout(() => {
        setHasError(false);
        errorTimerRef.current = null;
      }, 2000);
      return;
    }

    // Guardar y salir de edición
    setIsEditing(false);
    onSave(studentId, evaluationId, temaId, parsed);
  }, [inputValue, onSave, studentId, evaluationId, temaId]);

  // Gestión de teclas en modo edición
  const handleKeyDown = useCallback((e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      handleSave();
      // Emitir evento al handler de navegación para que mueva foco tras guardar
      if (onKeyDownProp) {
        onKeyDownProp(e);
      }
    } else if (e.key === 'Tab') {
      e.preventDefault();
      // Guardar antes de moverse
      handleSave();
      // Emitir evento al handler de navegación (Tab o Shift+Tab)
      if (onKeyDownProp) {
        onKeyDownProp(e);
      }
    } else if (e.key === 'Escape') {
      e.preventDefault();
      setIsEditing(false);
      setHasError(false);
    }
  }, [handleSave, onKeyDownProp]);

  // Blur → guardar
  const handleBlur = useCallback(() => {
    handleSave();
  }, [handleSave]);

  // Clase base de la celda
  const celdaClasses = [
    styles.celda,
    value != null ? colorClassMap[color] : styles.celdaEmpty,
    isSaving ? styles.saving : '',
  ].filter(Boolean).join(' ');

  // Modo edición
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
          onKeyDown={handleKeyDown}
          onBlur={handleBlur}
          aria-label={`Calificación de ${studentId}`}
          aria-invalid={hasError}
        />
      </div>
    );
  }

  // Construir aria-label descriptivo con indicador de accesibilidad
  const { label: accessibilityLabel } = getAccessibilityIndicator(color);
  const ariaLabel = value != null
    ? `Calificación ${value}${accessibilityLabel ? `, ${accessibilityLabel}` : ''}. Clic para editar.`
    : 'Sin calificación. Clic para agregar.';

  // Modo lectura
  return (
    <div
      ref={cellRef}
      className={celdaClasses}
      onClick={handleClick}
      onDoubleClick={handleDoubleClick}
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
  /** Handler de teclado para navegación (Enter, Tab, Shift+Tab). Recibe el evento de teclado. */
  onKeyDown: PropTypes.func,
  /** Ref del DOM para la celda exterior (usado por navegación por teclado) */
  cellRef: PropTypes.oneOfType([
    PropTypes.func,
    PropTypes.shape({ current: PropTypes.any }),
  ]),
};
