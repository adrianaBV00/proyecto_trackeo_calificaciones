import { useState, useCallback } from 'react';
import PropTypes from 'prop-types';
import {
  Microphone,
  MicrophoneSlash,
  CheckCircle,
  WarningCircle,
  UserCircle,
  Users,
} from '@phosphor-icons/react';
import { useVoiceRecognition } from '../../hooks/useVoiceRecognition.js';
import { ATTENDANCE_STATUS } from '../../data/constants.js';
import styles from './AttendanceVoice.module.css';

const STATUS_LABELS = {
  [ATTENDANCE_STATUS.PRESENTE]: 'Presente',
  [ATTENDANCE_STATUS.AUSENTE]: 'Ausente',
  [ATTENDANCE_STATUS.RETARDO]: 'Retardo',
};

/**
 * Componente de registro de asistencia por voz.
 * Usa Web Speech API para interpretar comandos con formato:
 * - "[nombre] [presente|ausente|retardo]"
 * - "TODOS [presente|ausente|retardo]"
 * 
 * Muestra indicador de escucha activa, sugerencias fonéticas
 * y validación de estado.
 */
export default function AttendanceVoice({
  students,
  onIndividualCommand,
  onBulkCommand,
  disabled = false,
}) {
  const [pendingCommand, setPendingCommand] = useState(null);
  const [lastResult, setLastResult] = useState(null);

  /**
   * Callback cuando se interpreta un comando de voz.
   */
  const handleVoiceCommand = useCallback((command) => {
    if (!command) return;

    // command: { student: object|null, status: string, isBulk: boolean }
    setPendingCommand(command);
    setLastResult(null);
  }, []);

  const {
    isListening,
    transcript,
    error,
    suggestions,
    startListening,
    stopListening,
  } = useVoiceRecognition({
    students: students.map(s => ({ id: s.id, nombre: s.nombreCompleto })),
    mode: 'attendance',
    onCommand: handleVoiceCommand,
  });

  /**
   * Confirma el comando pendiente.
   */
  const handleConfirm = useCallback(async () => {
    if (!pendingCommand) return;

    try {
      if (pendingCommand.isBulk) {
        await onBulkCommand(pendingCommand.status);
      } else {
        await onIndividualCommand(pendingCommand.student.id, pendingCommand.status);
      }
      setLastResult({ success: true, command: pendingCommand });
      setPendingCommand(null);
    } catch (err) {
      setLastResult({ success: false, message: err.message || 'Error al guardar' });
      setPendingCommand(null);
    }
  }, [pendingCommand, onIndividualCommand, onBulkCommand]);

  /**
   * Cancela el comando pendiente.
   */
  const handleCancel = useCallback(() => {
    setPendingCommand(null);
  }, []);

  /**
   * Selecciona un estudiante de las sugerencias fonéticas.
   */
  const handleSuggestionSelect = useCallback((suggestion) => {
    // Recrear el comando con el estudiante seleccionado
    if (pendingCommand) {
      setPendingCommand({
        ...pendingCommand,
        student: suggestion.student,
        isBulk: false,
      });
    }
  }, [pendingCommand]);

  /**
   * Determina si el estado dictado es inválido.
   */
  const isInvalidStatus = transcript && !pendingCommand && !error &&
    transcript.trim().split(/\s+/).length >= 2;

  return (
    <div className={styles.container}>
      {/* Botón de micrófono */}
      <div className={styles.micSection}>
        <button
          type="button"
          className={`${styles.micButton} ${isListening ? styles.listening : ''}`}
          onClick={isListening ? stopListening : startListening}
          disabled={disabled}
          aria-label={isListening ? 'Detener reconocimiento de voz' : 'Iniciar reconocimiento de voz'}
        >
          {isListening ? (
            <MicrophoneSlash size={28} weight="bold" aria-hidden="true" />
          ) : (
            <Microphone size={28} weight="bold" aria-hidden="true" />
          )}
        </button>

        {/* Indicador de escucha activa */}
        {isListening && (
          <div className={styles.listeningIndicator} role="status" aria-live="polite">
            <span className={styles.pulse} aria-hidden="true"></span>
            <span className={styles.listeningText}>Escuchando...</span>
          </div>
        )}
      </div>

      {/* Instrucciones de uso */}
      {!isListening && !pendingCommand && !lastResult && (
        <div className={styles.instructions}>
          <p className={styles.instructionTitle}>Comandos de voz:</p>
          <ul className={styles.instructionList}>
            <li><strong>[nombre]</strong> presente / ausente / retardo</li>
            <li><strong>TODOS</strong> presente / ausente / retardo</li>
          </ul>
        </div>
      )}

      {/* Transcript actual */}
      {transcript && isListening && (
        <div className={styles.transcriptSection}>
          <p className={styles.transcriptLabel}>Texto reconocido:</p>
          <p className={styles.transcriptText}>&ldquo;{transcript}&rdquo;</p>
        </div>
      )}

      {/* Error de voz */}
      {error && (
        <div className={styles.errorSection} role="alert">
          <WarningCircle size={20} weight="bold" aria-hidden="true" />
          <span className={styles.errorText}>{error}</span>
        </div>
      )}

      {/* Estado inválido */}
      {isInvalidStatus && !suggestions.length && (
        <div className={styles.invalidStatus} role="alert">
          <WarningCircle size={20} weight="bold" aria-hidden="true" />
          <span>
            Estado no reconocido. Los estados válidos son: <strong>presente</strong>, <strong>ausente</strong> o <strong>retardo</strong>.
          </span>
        </div>
      )}

      {/* Sugerencias fonéticas */}
      {suggestions.length > 0 && !pendingCommand && (
        <div className={styles.suggestionsSection}>
          <p className={styles.suggestionsTitle}>
            No se encontró coincidencia exacta. ¿Quisiste decir?
          </p>
          <div className={styles.suggestionsList}>
            {suggestions.map((suggestion) => (
              <button
                key={suggestion.student.id}
                type="button"
                className={styles.suggestionButton}
                onClick={() => handleSuggestionSelect(suggestion)}
                aria-label={`Seleccionar ${suggestion.student.nombre}`}
              >
                <UserCircle size={18} weight="regular" aria-hidden="true" />
                <span>{suggestion.student.nombre}</span>
                <span className={styles.similarityBadge}>
                  {Math.round(suggestion.similarity * 100)}%
                </span>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Comando pendiente de confirmación */}
      {pendingCommand && (
        <div className={styles.confirmSection} role="dialog" aria-label="Confirmar registro">
          <div className={styles.confirmHeader}>
            {pendingCommand.isBulk ? (
              <>
                <Users size={24} weight="bold" className={styles.confirmIcon} aria-hidden="true" />
                <span className={styles.confirmText}>
                  Registrar <strong>TODOS</strong> como{' '}
                  <strong className={styles[`status_${pendingCommand.status}`]}>
                    {STATUS_LABELS[pendingCommand.status]}
                  </strong>
                </span>
              </>
            ) : (
              <>
                <UserCircle size={24} weight="bold" className={styles.confirmIcon} aria-hidden="true" />
                <span className={styles.confirmText}>
                  <strong>{pendingCommand.student?.nombre || 'Estudiante'}</strong> →{' '}
                  <strong className={styles[`status_${pendingCommand.status}`]}>
                    {STATUS_LABELS[pendingCommand.status]}
                  </strong>
                </span>
              </>
            )}
          </div>

          <div className={styles.confirmActions}>
            <button
              type="button"
              className={styles.confirmButton}
              onClick={handleConfirm}
              aria-label="Confirmar registro"
            >
              <CheckCircle size={18} weight="bold" aria-hidden="true" />
              Confirmar
            </button>
            <button
              type="button"
              className={styles.cancelButton}
              onClick={handleCancel}
              aria-label="Cancelar registro"
            >
              Cancelar
            </button>
          </div>
        </div>
      )}

      {/* Resultado del último comando */}
      {lastResult && (
        <div
          className={`${styles.resultSection} ${lastResult.success ? styles.resultSuccess : styles.resultError}`}
          role="status"
          aria-live="polite"
        >
          {lastResult.success ? (
            <>
              <CheckCircle size={20} weight="fill" aria-hidden="true" />
              <span>
                {lastResult.command.isBulk
                  ? `Todos registrados como ${STATUS_LABELS[lastResult.command.status]}`
                  : `${lastResult.command.student?.nombre} → ${STATUS_LABELS[lastResult.command.status]}`
                }
              </span>
            </>
          ) : (
            <>
              <WarningCircle size={20} weight="fill" aria-hidden="true" />
              <span>{lastResult.message}</span>
            </>
          )}
        </div>
      )}
    </div>
  );
}

AttendanceVoice.propTypes = {
  students: PropTypes.arrayOf(
    PropTypes.shape({
      id: PropTypes.string.isRequired,
      nombreCompleto: PropTypes.string.isRequired,
    })
  ).isRequired,
  onIndividualCommand: PropTypes.func.isRequired,
  onBulkCommand: PropTypes.func.isRequired,
  disabled: PropTypes.bool,
};
