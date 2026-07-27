import { useState, useRef, useCallback, useEffect } from 'react';
import PropTypes from 'prop-types';
import { getColorForValue, isValidGradeValue } from '../../services/calificacionesSpreadsheetService.js';
import styles from './CalificacionesCell.module.css';

/**
 * Celda individual del spreadsheet de calificaciones.
 * - Modo lectura: muestra valor numérico con fondo de color según umbrales.
 * - Modo edición: activado con doble clic, input numérico (0-10, step 0.1).
 * - Guardar con Enter o blur, validar rango antes de guardar.
 * - Indicador de error para valores inválidos (shake + borde rojo).
 * - Indicador visual de guardado en progreso.
 */
export default function CalificacionesCell({
  studentId,
  evaluationId,
  value,
  umbrales,
  onSave,
  isSaving = false,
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

  // Activar modo edición con doble clic
  const handleDoubleClick = useCallback(() => {
    if (isSaving) return;
    setIsEditing(true);
    setInputValue(value != null ? String(value) : '');
    setHasError(false);
  }, [isSaving, value]);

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
    onSave(studentId, evaluationId, parsed);
  }, [inputValue, onSave, studentId, evaluationId]);

  // Enter → guardar
  const handleKeyDown = useCallback((e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      handleSave();
    } else if (e.key === 'Escape') {
      e.preventDefault();
      setIsEditing(false);
      setHasError(false);
    }
  }, [handleSave]);

  // Blur → guardar
  const handleBlur = useCallback(() => {
    handleSave();
  }, [handleSave]);

  // Clase base de la celda
  const celdaClasses = [
    styles.celda,
    colorClassMap[color],
    isSaving ? styles.saving : '',
  ].filter(Boolean).join(' ');

  // Modo edición
  if (isEditing) {
    return (
      <div className={`${styles.celda} ${styles.celdaNeutro}`}>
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

  // Modo lectura
  return (
    <div
      className={celdaClasses}
      onDoubleClick={handleDoubleClick}
      role="gridcell"
      tabIndex={0}
      aria-label={value != null ? `Calificación ${value}` : 'Sin calificación'}
    >
      <span className={styles.valor}>
        {value != null ? value : ''}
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
  value: PropTypes.number,
  umbrales: PropTypes.object.isRequired,
  onSave: PropTypes.func.isRequired,
  isSaving: PropTypes.bool,
};
