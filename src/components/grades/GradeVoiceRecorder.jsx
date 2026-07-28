import { useState, useCallback } from 'react';
import PropTypes from 'prop-types';
import { Microphone, MicrophoneSlash, Check, X } from '@phosphor-icons/react';
import { useVoiceRecognition } from '../../hooks/useVoiceRecognition.js';
import { LIMITS } from '../../data/constants.js';
import styles from './GradeVoiceRecorder.module.css';

/**
 * GradeVoiceRecorder - Componente para registro de calificaciones por voz.
 *
 * Muestra un botón de micrófono, indicador de escucha activa (pulsing),
 * confirmación del comando reconocido, sugerencias fonéticas y mensajes de error.
 * Modo continuo: sigue escuchando tras cada comando sin reactivación manual.
 *
 * @param {Object} props
 * @param {Array<{id: string, nombre: string}>} props.students - Estudiantes del grupo activo
 * @param {function} props.onGradeConfirmed - Callback al confirmar calificación ({ student, grade })
 * @param {string} [props.className] - Clase CSS adicional para el contenedor
 */
export function GradeVoiceRecorder({ students = [], onGradeConfirmed, className }) {
  const [pendingCommand, setPendingCommand] = useState(null);
  const [rangeError, setRangeError] = useState(null);

  /**
   * Callback invocado cuando el hook interpreta un comando válido.
   */
  const handleCommand = useCallback((command) => {
    setRangeError(null);

    // Validar rango de calificación
    if (command.grade < LIMITS.MIN_GRADE || command.grade > LIMITS.MAX_GRADE) {
      setRangeError(
        `El valor ${command.grade} no es válido. La calificación debe ser un número entre ${LIMITS.MIN_GRADE} y ${LIMITS.MAX_GRADE}.`
      );
      setPendingCommand(null);
      return;
    }

    setPendingCommand(command);
  }, []);

  const {
    isListening,
    transcript,
    error,
    suggestions,
    startListening,
    stopListening
  } = useVoiceRecognition({
    students,
    mode: 'grades',
    onCommand: handleCommand
  });

  /**
   * Confirma la calificación detectada y la registra.
   */
  const handleConfirm = useCallback(() => {
    if (pendingCommand && onGradeConfirmed) {
      onGradeConfirmed({
        student: pendingCommand.student,
        grade: pendingCommand.grade
      });
    }
    setPendingCommand(null);
  }, [pendingCommand, onGradeConfirmed]);

  /**
   * Rechaza el comando detectado.
   */
  const handleReject = useCallback(() => {
    setPendingCommand(null);
  }, []);

  /**
   * Selecciona una sugerencia fonética y genera un comando con ella.
   */
  const handleSelectSuggestion = useCallback((student) => {
    // Buscar si hay una calificación detectada en el último transcript
    const words = (transcript || '').trim().split(/\s+/);
    const lastWord = words[words.length - 1];
    const grade = parseInt(lastWord, 10);

    if (!isNaN(grade) && grade >= LIMITS.MIN_GRADE && grade <= LIMITS.MAX_GRADE) {
      setPendingCommand({ student, grade, confidence: 1.0 });
    } else {
      setPendingCommand({ student, grade: null, confidence: 1.0 });
    }
  }, [transcript]);

  /**
   * Alterna entre iniciar y detener la escucha.
   */
  const handleToggleListening = useCallback(() => {
    if (isListening) {
      stopListening();
    } else {
      setPendingCommand(null);
      setRangeError(null);
      startListening();
    }
  }, [isListening, startListening, stopListening]);

  const containerClass = [styles.container, className].filter(Boolean).join(' ');
  const micButtonClass = [
    styles.micButton,
    isListening ? styles.micButtonListening : ''
  ].filter(Boolean).join(' ');
  const statusClass = [
    styles.statusLabel,
    isListening ? styles.statusLabelListening : ''
  ].filter(Boolean).join(' ');

  return (
    <div className={containerClass}>
      {/* Botón de micrófono */}
      <button
        className={micButtonClass}
        onClick={handleToggleListening}
        aria-label={isListening ? 'Detener escucha' : 'Iniciar escucha por voz'}
        aria-pressed={isListening}
        type="button"
      >
        {isListening ? (
          <MicrophoneSlash weight="bold" />
        ) : (
          <Microphone weight="bold" />
        )}
      </button>

      {/* Label de estado */}
      <span className={statusClass}>
        {isListening ? 'Escuchando...' : 'Toca para dictar calificaciones'}
      </span>

      {/* Badge de modo continuo */}
      {isListening && (
        <span className={styles.continuousBadge} aria-live="polite">
          <span className={styles.continuousDot} aria-hidden="true" />
          Modo continuo activo
        </span>
      )}

      {/* Transcript */}
      {transcript && !pendingCommand && !error && !rangeError && (
        <p className={styles.transcript} aria-live="polite">
          Escuché: &ldquo;{transcript}&rdquo;
        </p>
      )}

      {/* Error de rango */}
      {rangeError && (
        <div className={styles.errorMessage} role="alert">
          {rangeError}
        </div>
      )}

      {/* Error del hook */}
      {error && !rangeError && (
        <div className={styles.errorMessage} role="alert">
          {error}
        </div>
      )}

      {/* Tarjeta de confirmación del comando */}
      {pendingCommand && pendingCommand.grade !== null && (
        <div className={styles.commandCard} aria-live="assertive">
          <p className={styles.commandQuestion}>
            ¿Registrar a{' '}
            <span className={styles.commandHighlight}>
              {pendingCommand.student.nombre}
            </span>{' '}
            con calificación{' '}
            <span className={styles.commandHighlight}>
              {pendingCommand.grade}
            </span>
            ?
          </p>
          <div className={styles.commandActions}>
            <button
              className={styles.confirmButton}
              onClick={handleConfirm}
              type="button"
              aria-label="Confirmar calificación"
            >
              <Check weight="bold" size={18} style={{ marginRight: 4 }} />
              Confirmar
            </button>
            <button
              className={styles.rejectButton}
              onClick={handleReject}
              type="button"
              aria-label="Rechazar calificación"
            >
              <X weight="bold" size={18} style={{ marginRight: 4 }} />
              Rechazar
            </button>
          </div>
        </div>
      )}

      {/* Sugerencias fonéticas */}
      {suggestions.length > 0 && !pendingCommand && (
        <div className={styles.suggestionsContainer} aria-live="polite">
          <p className={styles.suggestionsTitle}>
            No se encontró coincidencia exacta. ¿Quisiste decir?
          </p>
          <div className={styles.suggestionsList} role="list">
            {suggestions.map((suggestion) => (
              <button
                key={suggestion.student.id}
                className={styles.suggestionButton}
                onClick={() => handleSelectSuggestion(suggestion.student)}
                type="button"
                role="listitem"
              >
                {suggestion.student.nombre}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

GradeVoiceRecorder.propTypes = {
  students: PropTypes.arrayOf(
    PropTypes.shape({
      id: PropTypes.string.isRequired,
      nombre: PropTypes.string.isRequired
    })
  ).isRequired,
  onGradeConfirmed: PropTypes.func.isRequired,
  className: PropTypes.string
};

export default GradeVoiceRecorder;
