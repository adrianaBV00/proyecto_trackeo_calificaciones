import { useState, useRef, useCallback, useEffect } from 'react';
import PropTypes from 'prop-types';
import { FloppyDisk, ArrowCounterClockwise, CheckCircle } from '@phosphor-icons/react';
import { saveBatchGrades } from '../../services';
import { LIMITS } from '../../data/constants.js';
import GradeInputCell from './GradeInputCell';
import styles from './BulkGradeInput.module.css';

const UNDO_TIMEOUT_MS = 5000;

/**
 * Componente de registro masivo de calificaciones tipo spreadsheet.
 * Permite capturar calificaciones de todos los alumnos de forma rápida
 * con navegación por teclado (Enter/Tab → siguiente alumno).
 *
 * Incluye:
 * - Indicador de progreso "15/30 capturados"
 * - Validación inline (0-10, max 1 decimal)
 * - Pre-llenado con calificaciones existentes
 * - Toast de confirmación con undo (5 segundos para deshacer)
 * - Teclado numérico en mobile (inputMode="decimal")
 */
export default function BulkGradeInput({
  students,
  evaluationId,
  topicId,
  existingGrades,
  onSaveComplete,
}) {
  const [values, setValues] = useState({});
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState(null);
  const inputRefs = useRef([]);

  // Undo state
  const [undoState, setUndoState] = useState(null);
  const undoTimerRef = useRef(null);

  // Inicializar con calificaciones existentes (sub-task 6.7)
  useEffect(() => {
    const initial = {};
    if (existingGrades && existingGrades.length > 0) {
      for (const grade of existingGrades) {
        initial[grade.estudianteId] = String(grade.valor);
      }
    }
    setValues(initial);
    setSaveError(null);
    setUndoState(null);
  }, [existingGrades, evaluationId]);

  // Cleanup undo timer on unmount
  useEffect(() => {
    return () => {
      if (undoTimerRef.current) clearTimeout(undoTimerRef.current);
    };
  }, []);

  // Progress indicator (sub-task 6.5)
  const capturedCount = Object.values(values).filter(v => v !== '' && v !== undefined).length;
  const totalStudents = students.length;
  const progressPercent = totalStudents > 0 ? Math.round((capturedCount / totalStudents) * 100) : 0;

  /** Valida un valor de calificación (sub-task 6.4). */
  function validateGrade(value) {
    if (value === '' || value === undefined) return null;
    const num = parseFloat(value);
    if (isNaN(num)) return 'Valor inválido';
    if (num < LIMITS.MIN_GRADE) return `Mínimo ${LIMITS.MIN_GRADE}`;
    if (num > LIMITS.MAX_GRADE) return `Máximo ${LIMITS.MAX_GRADE}`;
    if (value.includes('.') && value.split('.')[1].length > 1) return 'Máximo 1 decimal';
    return null;
  }

  /** Maneja cambio de valor en un GradeInputCell. */
  const handleCellChange = useCallback((studentId, value, error) => {
    setValues(prev => ({ ...prev, [studentId]: value }));
    setErrors(prev => {
      const next = { ...prev };
      if (error) next[studentId] = error;
      else delete next[studentId];
      return next;
    });
    // Clear undo state on new edits
    if (undoState) {
      setUndoState(null);
      if (undoTimerRef.current) clearTimeout(undoTimerRef.current);
    }
  }, [undoState]);

  /** Avanza al siguiente input (sub-task 6.3). */
  const handleAdvance = useCallback((index) => {
    const nextIndex = index + 1;
    if (nextIndex < students.length && inputRefs.current[nextIndex]) {
      inputRefs.current[nextIndex].focus();
      inputRefs.current[nextIndex].select();
    }
  }, [students.length]);

  /** Deshace el último guardado (sub-task 6.8). */
  const handleUndo = useCallback(() => {
    if (!undoState) return;
    // Restore previous values
    setValues(undoState.previousValues);
    setUndoState(null);
    if (undoTimerRef.current) clearTimeout(undoTimerRef.current);
  }, [undoState]);

  /** Guarda todas las calificaciones capturadas (sub-task 6.6). */
  const handleSave = useCallback(async () => {
    // Validar todas
    const newErrors = {};
    const gradesToSave = [];

    for (const student of students) {
      const value = values[student.id];
      if (value === '' || value === undefined) continue;
      const error = validateGrade(value);
      if (error) {
        newErrors[student.id] = error;
      } else {
        gradesToSave.push({
          estudianteId: student.id,
          evaluacionId: evaluationId,
          temaId: topicId,
          valor: parseFloat(value),
        });
      }
    }

    if (Object.keys(newErrors).length > 0) {
      setErrors(newErrors);
      setSaveError('Corrige los errores antes de guardar.');
      return;
    }

    if (gradesToSave.length === 0) {
      setSaveError('No hay calificaciones para guardar.');
      return;
    }

    // Save previous state for undo
    const previousValues = { ...values };

    setSaving(true);
    setSaveError(null);

    try {
      const result = await saveBatchGrades(gradesToSave);

      // Set undo state with 5 second timeout (sub-task 6.8)
      const undo = {
        previousValues,
        savedCount: result.saved + result.updated,
        timestamp: Date.now(),
      };
      setUndoState(undo);

      // Auto-dismiss undo after 5 seconds
      if (undoTimerRef.current) clearTimeout(undoTimerRef.current);
      undoTimerRef.current = setTimeout(() => {
        setUndoState(null);
      }, UNDO_TIMEOUT_MS);

      if (onSaveComplete) onSaveComplete();
    } catch (err) {
      setSaveError(err.message || 'Error al guardar las calificaciones.');
    } finally {
      setSaving(false);
    }
  }, [students, values, evaluationId, topicId, onSaveComplete]);

  if (!evaluationId) {
    return (
      <div className={styles.emptyState}>
        <p>Selecciona un tema y evaluación para usar el registro masivo.</p>
      </div>
    );
  }

  return (
    <div className={styles.container}>
      {/* Barra de progreso (sub-task 6.5) */}
      <div className={styles.progressBar}>
        <div className={styles.progressInfo}>
          <span className={styles.progressText}>{capturedCount}/{totalStudents} capturados</span>
          <span className={styles.progressPercent}>{progressPercent}%</span>
        </div>
        <div className={styles.progressTrack}>
          <div className={styles.progressFill} style={{ width: `${progressPercent}%` }} />
        </div>
      </div>

      {/* Lista de alumnos con GradeInputCell (sub-tasks 6.2, 6.3, 6.4, 6.7, 6.10) */}
      <div className={styles.list} role="list">
        {students.map((student, index) => {
          const value = values[student.id] || '';
          const error = errors[student.id];
          const hasExisting = existingGrades?.some(g => g.estudianteId === student.id);

          return (
            <div
              key={student.id}
              className={`${styles.row} ${error ? styles.rowError : ''} ${value ? styles.rowFilled : ''}`}
              role="listitem"
            >
              <div className={styles.studentInfo}>
                <span className={styles.listNumber}>{student.numeroDeLista}</span>
                <span className={styles.studentName}>{student.nombreCompleto}</span>
                {hasExisting && <span className={styles.existingBadge}>Existente</span>}
              </div>
              <GradeInputCell
                ref={el => { inputRefs.current[index] = el; }}
                value={value}
                onChange={(newVal, err) => handleCellChange(student.id, newVal, err)}
                onAdvance={() => handleAdvance(index)}
                studentName={student.nombreCompleto}
                hasError={!!error}
                errorMessage={error}
              />
            </div>
          );
        })}
      </div>

      {/* Toast de undo (sub-task 6.8) */}
      {undoState && (
        <div className={styles.undoToast} role="alert" aria-live="polite">
          <CheckCircle size={18} weight="bold" className={styles.undoIcon} />
          <span className={styles.undoText}>
            {undoState.savedCount} calificaciones guardadas
          </span>
          <button
            type="button"
            className={styles.undoBtn}
            onClick={handleUndo}
            aria-label="Deshacer guardado"
          >
            <ArrowCounterClockwise size={16} weight="bold" />
            Deshacer
          </button>
        </div>
      )}

      {/* Barra de acciones sticky abajo (sub-task 6.6) */}
      <div className={styles.actionBar}>
        {saveError && <p className={styles.saveError}>{saveError}</p>}
        <button
          type="button"
          className={styles.saveBtn}
          onClick={handleSave}
          disabled={saving || capturedCount === 0}
        >
          <FloppyDisk size={20} weight="bold" />
          {saving ? 'Guardando...' : `Guardar ${capturedCount} calificaciones`}
        </button>
      </div>
    </div>
  );
}

BulkGradeInput.propTypes = {
  students: PropTypes.array.isRequired,
  evaluationId: PropTypes.string,
  topicId: PropTypes.string,
  existingGrades: PropTypes.array,
  onSaveComplete: PropTypes.func,
};
