import PropTypes from 'prop-types';
import EvidenciaUpload from './EvidenciaUpload';
import styles from './MobileGradeCard.module.css';

/**
 * Máximo de caracteres permitidos en la retroalimentación.
 */
const MAX_FEEDBACK_CHARS = 500;

/**
 * Determina la clase CSS del semáforo según la calificación.
 * @param {number|null} grade - Calificación de 0 a 10
 * @returns {string} Clase CSS del semáforo
 */
function getSemaforoClass(grade) {
  if (grade === null || grade === undefined || grade === '') return styles.semaforoNeutral;
  const num = Number(grade);
  if (isNaN(num)) return styles.semaforoNeutral;
  if (num >= 7) return styles.semaforoVerde;
  if (num >= 5) return styles.semaforoAmarillo;
  return styles.semaforoRojo;
}

/**
 * Obtiene la etiqueta del semáforo para accesibilidad.
 * @param {number|null} grade - Calificación de 0 a 10
 * @returns {string} Etiqueta descriptiva
 */
function getSemaforoLabel(grade) {
  if (grade === null || grade === undefined || grade === '') return 'Sin calificación';
  const num = Number(grade);
  if (isNaN(num)) return 'Sin calificación';
  if (num >= 7) return 'Destacado';
  if (num >= 5) return 'En desarrollo';
  return 'Requiere apoyo';
}

/**
 * Tarjeta móvil individual por alumno para registro de calificaciones.
 * Muestra nombre, número de lista, calificación (0-10) con semáforo,
 * campo de retroalimentación (500 chars) y evidencia fotográfica.
 */
export default function MobileGradeCard({
  studentName,
  listNumber,
  grade,
  feedback,
  calificacionId,
  existingBlob,
  compressing,
  uploadError,
  onGradeChange,
  onFeedbackChange,
  onEvidenceUpload,
}) {
  const feedbackLength = feedback ? feedback.length : 0;
  const isAtLimit = feedbackLength >= MAX_FEEDBACK_CHARS;

  function handleGradeChange(e) {
    const value = e.target.value;
    // Permite campo vacío o valores numéricos de 0 a 10
    if (value === '') {
      onGradeChange('');
      return;
    }
    const num = Number(value);
    if (!isNaN(num) && num >= 0 && num <= 10) {
      onGradeChange(value);
    }
  }

  function handleFeedbackChange(e) {
    const value = e.target.value;
    if (value.length <= MAX_FEEDBACK_CHARS) {
      onFeedbackChange(value);
    }
  }

  return (
    <article
      className={styles.card}
      aria-label={`Tarjeta de calificación de ${studentName}`}
    >
      {/* Header: número de lista + nombre */}
      <div className={styles.header}>
        <span className={styles.listNumber} aria-label={`Número de lista ${listNumber}`}>
          {listNumber}
        </span>
        <h3 className={styles.studentName}>{studentName}</h3>
      </div>

      {/* Sección de calificación con semáforo */}
      <div className={styles.gradeSection}>
        <label htmlFor={`grade-input-${calificacionId}`} className={styles.gradeLabel}>
          Calificación:
        </label>
        <input
          id={`grade-input-${calificacionId}`}
          type="number"
          min={0}
          max={10}
          step={1}
          value={grade}
          onChange={handleGradeChange}
          className={styles.gradeInput}
          aria-label={`Calificación de ${studentName}, rango de 0 a 10`}
          inputMode="numeric"
        />
        <span
          className={`${styles.semaforoDot} ${getSemaforoClass(grade)}`}
          role="img"
          aria-label={getSemaforoLabel(grade)}
          title={getSemaforoLabel(grade)}
        />
      </div>

      {/* Retroalimentación */}
      <div className={styles.feedbackSection}>
        <label htmlFor={`feedback-${calificacionId}`} className={styles.feedbackLabel}>
          Retroalimentación
        </label>
        <textarea
          id={`feedback-${calificacionId}`}
          value={feedback || ''}
          onChange={handleFeedbackChange}
          maxLength={MAX_FEEDBACK_CHARS}
          className={styles.feedbackTextarea}
          placeholder="Escribe retroalimentación para el alumno..."
          aria-label={`Retroalimentación para ${studentName}, máximo ${MAX_FEEDBACK_CHARS} caracteres`}
        />
        <span
          className={`${styles.charCounter} ${isAtLimit ? styles.charCounterLimit : ''}`}
          aria-live="polite"
        >
          {feedbackLength}/{MAX_FEEDBACK_CHARS}
        </span>
      </div>

      {/* Evidencia fotográfica */}
      <div className={styles.evidenceSection}>
        <span className={styles.evidenceLabel}>Evidencia</span>
        <EvidenciaUpload
          calificacionId={calificacionId}
          existingBlob={existingBlob}
          onUpload={onEvidenceUpload}
          compressing={compressing}
          error={uploadError}
        />
      </div>
    </article>
  );
}

MobileGradeCard.propTypes = {
  /** Nombre completo del alumno */
  studentName: PropTypes.string.isRequired,
  /** Número de lista del alumno */
  listNumber: PropTypes.number.isRequired,
  /** Calificación actual (0-10) o cadena vacía */
  grade: PropTypes.oneOfType([PropTypes.number, PropTypes.string]),
  /** Texto de retroalimentación */
  feedback: PropTypes.string,
  /** ID de la calificación para asociar evidencia */
  calificacionId: PropTypes.string.isRequired,
  /** Blob existente de evidencia previamente guardada */
  existingBlob: PropTypes.instanceOf(Blob),
  /** Indica si se está comprimiendo la imagen */
  compressing: PropTypes.bool,
  /** Mensaje de error de subida de evidencia */
  uploadError: PropTypes.string,
  /** Callback al cambiar la calificación: (value) => void */
  onGradeChange: PropTypes.func.isRequired,
  /** Callback al cambiar la retroalimentación: (value) => void */
  onFeedbackChange: PropTypes.func.isRequired,
  /** Callback al subir evidencia: (calificacionId, file) => void */
  onEvidenceUpload: PropTypes.func,
};
