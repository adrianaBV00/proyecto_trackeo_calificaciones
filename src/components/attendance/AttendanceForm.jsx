import { useState, useCallback, useRef, useEffect } from 'react';
import PropTypes from 'prop-types';
import { CheckCircle, Warning, NoteBlank } from '@phosphor-icons/react';
import { ATTENDANCE_STATUS } from '../../data/constants.js';
import AttendanceStatusButton from './AttendanceStatusButton.jsx';
import NotaRapida from '../students/NotaRapida.jsx';
import styles from './AttendanceForm.module.css';

/**
 * Formulario de asistencia manual.
 * Muestra la lista de estudiantes con botones Presente/Ausente/Retardo.
 * Permite registrar o modificar la asistencia por estudiante.
 */
export default function AttendanceForm({
  students,
  attendanceMap,
  onStatusChange,
  disabled = false,
  isModifying = false,
  grupoId = '',
  temas = [],
}) {
  // Track recently saved students for visual confirmation
  const [savedStudents, setSavedStudents] = useState({});
  // Track which student has the nota popover open
  const [notaOpenFor, setNotaOpenFor] = useState(null);
  const notaRef = useRef(null);

  const handleStatusClick = useCallback(async (studentId, status) => {
    try {
      await onStatusChange(studentId, status);
      // Show confirmation for 2 seconds
      setSavedStudents(prev => ({ ...prev, [studentId]: true }));
      setTimeout(() => {
        setSavedStudents(prev => {
          const next = { ...prev };
          delete next[studentId];
          return next;
        });
      }, 2000);
    } catch (err) {
      // Error handled by parent component
      console.error('Error al registrar asistencia:', err);
    }
  }, [onStatusChange]);

  // Close nota popover on click outside
  useEffect(() => {
    function handleClickOutside(e) {
      if (notaRef.current && !notaRef.current.contains(e.target)) {
        setNotaOpenFor(null);
      }
    }
    if (notaOpenFor) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [notaOpenFor]);

  if (!students || students.length === 0) {
    return (
      <div className={styles.emptyState}>
        <p className={styles.emptyText}>No hay estudiantes en este grupo.</p>
      </div>
    );
  }

  return (
    <div className={styles.container}>
      {isModifying && (
        <div className={styles.modifyBanner} role="alert">
          <Warning size={18} weight="bold" aria-hidden="true" />
          <span>Ya existe un registro para esta fecha. Puedes modificar los estados individuales.</span>
        </div>
      )}

      <div className={styles.list} role="list" aria-label="Lista de asistencia">
        {students.map((student) => {
          const currentStatus = attendanceMap[student.id] || null;
          const justSaved = savedStudents[student.id];

          return (
            <div
              key={student.id}
              className={`${styles.studentRow} ${justSaved ? styles.saved : ''}`}
              role="listitem"
            >
              <div className={styles.studentInfo}>
                <span className={styles.studentNumber}>{student.numeroDeLista}.</span>
                <span className={styles.studentName}>{student.nombreCompleto}</span>
                {justSaved && (
                  <CheckCircle
                    size={18}
                    weight="fill"
                    className={styles.savedIcon}
                    aria-label="Guardado"
                  />
                )}
                {grupoId && (
                  <div className={styles.notaWrapper} ref={notaOpenFor === student.id ? notaRef : undefined}>
                    <button
                      className={styles.notaBtn}
                      onClick={() => setNotaOpenFor(notaOpenFor === student.id ? null : student.id)}
                      aria-label={`Nota rápida para ${student.nombreCompleto}`}
                      title="Nota rápida"
                    >
                      <NoteBlank size={16} weight="regular" />
                    </button>
                    {notaOpenFor === student.id && (
                      <NotaRapida
                        estudianteId={student.id}
                        grupoId={grupoId}
                        nombreEstudiante={student.nombreCompleto}
                        temas={temas}
                        visible={true}
                        onClose={() => setNotaOpenFor(null)}
                        mode="popover"
                      />
                    )}
                  </div>
                )}
              </div>

              <div className={styles.statusButtons} role="group" aria-label={`Estado de ${student.nombreCompleto}`}>
                <AttendanceStatusButton
                  status={ATTENDANCE_STATUS.PRESENTE}
                  isActive={currentStatus === ATTENDANCE_STATUS.PRESENTE}
                  onClick={(status) => handleStatusClick(student.id, status)}
                  disabled={disabled}
                />
                <AttendanceStatusButton
                  status={ATTENDANCE_STATUS.AUSENTE}
                  isActive={currentStatus === ATTENDANCE_STATUS.AUSENTE}
                  onClick={(status) => handleStatusClick(student.id, status)}
                  disabled={disabled}
                />
                <AttendanceStatusButton
                  status={ATTENDANCE_STATUS.RETARDO}
                  isActive={currentStatus === ATTENDANCE_STATUS.RETARDO}
                  onClick={(status) => handleStatusClick(student.id, status)}
                  disabled={disabled}
                />
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

AttendanceForm.propTypes = {
  students: PropTypes.arrayOf(
    PropTypes.shape({
      id: PropTypes.string.isRequired,
      nombreCompleto: PropTypes.string.isRequired,
      numeroDeLista: PropTypes.number.isRequired,
    })
  ).isRequired,
  attendanceMap: PropTypes.object.isRequired,
  onStatusChange: PropTypes.func.isRequired,
  disabled: PropTypes.bool,
  isModifying: PropTypes.bool,
  grupoId: PropTypes.string,
  temas: PropTypes.array,
};
