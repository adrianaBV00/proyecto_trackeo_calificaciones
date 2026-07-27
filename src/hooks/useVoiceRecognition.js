import { useState, useEffect, useRef, useCallback } from 'react';
import { parseGradeCommand, parseAttendanceCommand, findSimilarNames } from '../services/voiceService.js';
import { LIMITS } from '../data/constants.js';

/**
 * Hook personalizado para reconocimiento de voz usando Web Speech API.
 * Procesa comandos de voz para registro de calificaciones y asistencia.
 *
 * @param {Object} options
 * @param {Array<{id: string, nombre: string}>} options.students - Lista de estudiantes del grupo activo
 * @param {'grades'|'attendance'} options.mode - Modo de operación (calificaciones o asistencia)
 * @param {function} options.onCommand - Callback ejecutado cuando se interpreta un comando válido
 * @returns {{
 *   isListening: boolean,
 *   transcript: string,
 *   error: string|null,
 *   lastCommand: object|null,
 *   suggestions: Array,
 *   startListening: function,
 *   stopListening: function
 * }}
 */
export function useVoiceRecognition({ students = [], mode = 'grades', onCommand } = {}) {
  const [isListening, setIsListening] = useState(false);
  const [transcript, setTranscript] = useState('');
  const [error, setError] = useState(null);
  const [lastCommand, setLastCommand] = useState(null);
  const [suggestions, setSuggestions] = useState([]);

  const recognitionRef = useRef(null);
  const silenceTimerRef = useRef(null);
  const inactivityTimerRef = useRef(null);
  const isListeningRef = useRef(false);

  // Mantener ref sincronizada con el estado
  useEffect(() => {
    isListeningRef.current = isListening;
  }, [isListening]);

  /**
   * Limpia todos los timers activos.
   */
  const clearTimers = useCallback(() => {
    if (silenceTimerRef.current) {
      clearTimeout(silenceTimerRef.current);
      silenceTimerRef.current = null;
    }
    if (inactivityTimerRef.current) {
      clearTimeout(inactivityTimerRef.current);
      inactivityTimerRef.current = null;
    }
  }, []);

  /**
   * Inicia el timer de inactividad (30 segundos sin audio → desactivar).
   */
  const startInactivityTimer = useCallback(() => {
    if (inactivityTimerRef.current) {
      clearTimeout(inactivityTimerRef.current);
    }
    inactivityTimerRef.current = setTimeout(() => {
      if (isListeningRef.current) {
        stopListening();
      }
    }, LIMITS.VOICE_INACTIVITY_TIMEOUT_MS);
  }, []);

  /**
   * Inicia el timer de silencio (5 segundos sin voz → notificar).
   */
  const startSilenceTimer = useCallback(() => {
    if (silenceTimerRef.current) {
      clearTimeout(silenceTimerRef.current);
    }
    silenceTimerRef.current = setTimeout(() => {
      if (isListeningRef.current) {
        setError('No se detectó audio. Intente de nuevo.');
      }
    }, LIMITS.VOICE_SILENCE_TIMEOUT_MS);
  }, []);

  /**
   * Detiene el reconocimiento de voz.
   */
  const stopListening = useCallback(() => {
    clearTimers();
    if (recognitionRef.current) {
      recognitionRef.current.abort();
    }
    setIsListening(false);
  }, [clearTimers]);

  /**
   * Procesa el resultado del reconocimiento de voz.
   * @param {string} spokenText - Texto reconocido
   */
  const processCommand = useCallback((spokenText) => {
    if (!spokenText || !students || students.length === 0) {
      return;
    }

    setTranscript(spokenText);
    setError(null);
    setSuggestions([]);

    let result = null;

    if (mode === 'grades') {
      result = parseGradeCommand(spokenText, students);
    } else if (mode === 'attendance') {
      result = parseAttendanceCommand(spokenText, students);
    }

    if (result) {
      setLastCommand(result);
      if (onCommand) {
        onCommand(result);
      }
    } else {
      // Si no se encontró coincidencia, buscar sugerencias de nombre
      const words = spokenText.trim().split(/\s+/);
      const namePart = words.length > 1 ? words.slice(0, -1).join(' ') : spokenText;
      const similarNames = findSimilarNames(namePart, students);
      if (similarNames.length > 0) {
        setSuggestions(similarNames);
      }
    }
  }, [students, mode, onCommand]);

  /**
   * Inicia el reconocimiento de voz.
   */
  const startListening = useCallback(() => {
    // Verificar compatibilidad del navegador
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;

    if (!SpeechRecognition) {
      setError('El reconocimiento de voz no es compatible con este navegador.');
      return;
    }

    // Limpiar estado previo
    setError(null);
    setTranscript('');
    setSuggestions([]);

    // Crear instancia de reconocimiento
    const recognition = new SpeechRecognition();
    recognition.lang = 'es-MX';
    recognition.continuous = true;
    recognition.interimResults = false;

    recognition.onstart = () => {
      setIsListening(true);
      startSilenceTimer();
      startInactivityTimer();
    };

    recognition.onresult = (event) => {
      // Reiniciar timers al recibir resultado
      startSilenceTimer();
      startInactivityTimer();

      const lastResult = event.results[event.results.length - 1];
      if (lastResult.isFinal) {
        const spokenText = lastResult[0].transcript.trim();
        processCommand(spokenText);
      }
    };

    recognition.onerror = (event) => {
      if (event.error === 'no-speech') {
        setError('No se detectó audio. Intente de nuevo.');
      } else if (event.error === 'audio-capture') {
        setError('No se pudo acceder al micrófono. Verifique los permisos.');
        stopListening();
      } else if (event.error === 'not-allowed') {
        setError('Permiso de micrófono denegado. Habilite el acceso en la configuración del navegador.');
        stopListening();
      } else if (event.error !== 'aborted') {
        setError('Error en el reconocimiento de voz. Intente de nuevo.');
      }
    };

    recognition.onend = () => {
      // Modo continuo: reiniciar si aún debemos estar escuchando
      if (isListeningRef.current) {
        try {
          recognition.start();
        } catch {
          // Si no se puede reiniciar, detener
          setIsListening(false);
          clearTimers();
        }
      }
    };

    recognitionRef.current = recognition;

    try {
      recognition.start();
    } catch {
      setError('No se pudo iniciar el reconocimiento de voz.');
    }
  }, [processCommand, startSilenceTimer, startInactivityTimer, stopListening, clearTimers]);

  // Limpieza al desmontar el componente
  useEffect(() => {
    return () => {
      clearTimers();
      if (recognitionRef.current) {
        recognitionRef.current.abort();
        recognitionRef.current = null;
      }
    };
  }, [clearTimers]);

  return {
    isListening,
    transcript,
    error,
    lastCommand,
    suggestions,
    startListening,
    stopListening
  };
}
