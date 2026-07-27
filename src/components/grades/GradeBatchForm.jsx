import { useRef, useCallback } from 'react';
import PropTypes from 'prop-types';
import { ListNumbers } from '@phosphor-icons/react';
import GradeInput from './GradeInput';
import styles from './GradeBatchForm.module.css';

/**
 * Formulario batch para registrar calificaciones de todos los estudiantes
 * de un grupo en una vista desplazable (hasta 60 estudiantes).
 */
export default function GradeBatchForm({
  students,
  existingGrades,
  onGradeSubmit,
  disabled = false,
  bapMap = {},
  onBAPClick,
}) {
  // Create refs array for all student inputs
  const inputRefs = useRef([]);

  // Ensure refs array matches students length
  if (inputRefs.current.length !== students.length) {
    inputRefs.current = Array(students.length)
      .fill(null)
      .map((_, i) => inputRefs.current[i] || null);
  }

  const handleFocusNext = useCallback((currentIndex) => {
    const nextIndex = currentIndex + 1;
    if (nextIndex < students.length && inputRefs.current[nextIndex]) {
      inputRefs.current[nextIndex].focus();
    }
  }, [students.length]);

  // Map existing grades by studentId for quick lookup
  const gradesMap = {};
  if (existingGrades) {
    for (const grade of existingGrades) {
      gradesMap[grade.estudianteId] = grade.valor;
    }
  }

  if (students.length === 0) {
    return (
      <div className={styles.emptyContainer}>
        <ListNumbers size={48} weight="regular" className={styles.emptyIcon} />
        <p className={styles.emptyText}>
          No hay estudiantes en este grupo para calificar.
        </p>
      </div>
    );
  }

  return (
    <div className={styles.container}>
      <div className={styles.header}>
        <span className={styles.headerNumber}>#</span>
        <span className={styles.headerName}>Estudiante</span>
        <span className={styles.headerGrade}>Calificación</span>
      </div>

      <div className={styles.scrollArea} role="list" aria-label="Lista de estudiantes para calificar">
        {students.map((student, index) => (
          <GradeInput
            key={student.id}
            studentId={student.id}
            studentName={student.nombreCompleto}
            studentNumber={student.numeroDeLista}
            existingGrade={gradesMap[student.id] ?? null}
            onGradeSubmit={onGradeSubmit}
            onFocusNext={() => handleFocusNext(index)}
            inputRef={(el) => { inputRefs.current[index] = el; }}
            disabled={disabled}
            bapActivas={bapMap[student.id] || 0}
            onBAPClick={onBAPClick ? () => onBAPClick(student.id) : undefined}
          />
        ))}
      </div>

      <div className={styles.footer}>
        <span className={styles.footerText}>
          {students.length} {students.length === 1 ? 'estudiante' : 'estudiantes'}
          {' • '}
          {Object.keys(gradesMap).length} calificados
        </span>
      </div>
    </div>
  );
}

GradeBatchForm.propTypes = {
  students: PropTypes.arrayOf(
    PropTypes.shape({
      id: PropTypes.string.isRequired,
      nombreCompleto: PropTypes.string.isRequired,
      numeroDeLista: PropTypes.number.isRequired,
    })
  ).isRequired,
  existingGrades: PropTypes.arrayOf(
    PropTypes.shape({
      estudianteId: PropTypes.string.isRequired,
      valor: PropTypes.number.isRequired,
    })
  ),
  onGradeSubmit: PropTypes.func.isRequired,
  disabled: PropTypes.bool,
  /** Mapa de BAP activas: { [estudianteId]: number } */
  bapMap: PropTypes.objectOf(PropTypes.number),
  /** Callback al hacer clic en indicador BAP: (estudianteId) => void */
  onBAPClick: PropTypes.func,
};
