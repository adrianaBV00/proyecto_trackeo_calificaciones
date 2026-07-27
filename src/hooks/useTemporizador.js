import { useState, useCallback, useRef, useEffect } from 'react';
import { LIMITS_NUEVOS } from '../data/constants.js';

/**
 * Hook de cronómetro regresivo para el Modo Clase Vivo.
 * Usa useRef + requestAnimationFrame para precisión sin re-renders excesivos.
 *
 * Flujo:
 * 1. Se inicializa con una duración en minutos (1-60)
 * 2. iniciar() → comienza la cuenta regresiva
 * 3. pausar() → pausa sin perder el progreso
 * 4. reiniciar(minutos?) → reinicia con la misma o nueva duración
 * 5. Cuando llega a 0, se detiene automáticamente y ejecuta el callback onFinalizar
 *
 * @param {number} duracionMinutos - duración inicial en minutos (1-60)
 * @returns {{
 *   segundosRestantes: number,
 *   isRunning: boolean,
 *   iniciar: Function,
 *   pausar: Function,
 *   reiniciar: Function,
 *   onFinalizar: Function
 * }}
 */
export function useTemporizador(duracionMinutos) {
  const duracionClamped = Math.max(
    LIMITS_NUEVOS.TEMPORIZADOR_MIN_MINUTOS,
    Math.min(LIMITS_NUEVOS.TEMPORIZADOR_MAX_MINUTOS, Math.floor(duracionMinutos) || 1)
  );

  const [segundosRestantes, setSegundosRestantes] = useState(duracionClamped * 60);
  const [isRunning, setIsRunning] = useState(false);

  // Refs internas para el loop de animación
  const rafIdRef = useRef(null);
  const lastTimestampRef = useRef(null);
  const acumuladoRef = useRef(0);
  const segundosRef = useRef(duracionClamped * 60);
  const callbackFinRef = useRef(null);
  const isRunningRef = useRef(false);

  /**
   * Registra un callback que se ejecutará cuando el temporizador llegue a 0.
   * @param {Function} callback - función a ejecutar al finalizar
   */
  const onFinalizar = useCallback((callback) => {
    callbackFinRef.current = callback;
  }, []);

  // Ref to hold the tick function so we avoid "accessed before declaration" issues
  const tickRef = useRef(null);

  // Initialize tickRef in an effect (avoids ref access during render)
  useEffect(() => {
    tickRef.current = (timestamp) => {
      if (!isRunningRef.current) return;

      if (lastTimestampRef.current === null) {
        lastTimestampRef.current = timestamp;
      }

      const delta = timestamp - lastTimestampRef.current;
      lastTimestampRef.current = timestamp;
      acumuladoRef.current += delta;

      // Decrementar un segundo por cada 1000ms acumulados
      if (acumuladoRef.current >= 1000) {
        const secondsToSubtract = Math.floor(acumuladoRef.current / 1000);
        acumuladoRef.current = acumuladoRef.current % 1000;

        const nuevosSegundos = Math.max(0, segundosRef.current - secondsToSubtract);
        segundosRef.current = nuevosSegundos;
        setSegundosRestantes(nuevosSegundos);

        // Finalización automática
        if (nuevosSegundos <= 0) {
          isRunningRef.current = false;
          setIsRunning(false);
          rafIdRef.current = null;
          if (callbackFinRef.current) {
            callbackFinRef.current();
          }
          return;
        }
      }

      rafIdRef.current = requestAnimationFrame(tickRef.current);
    };
  }, []);

  /**
   * Inicia o reanuda la cuenta regresiva.
   * No hace nada si ya está corriendo o si los segundos son 0.
   */
  const iniciar = useCallback(() => {
    if (isRunningRef.current || segundosRef.current <= 0) return;

    isRunningRef.current = true;
    setIsRunning(true);
    lastTimestampRef.current = null;
    acumuladoRef.current = 0;
    rafIdRef.current = requestAnimationFrame((ts) => tickRef.current?.(ts));
  }, []);

  /**
   * Pausa la cuenta regresiva sin perder el progreso.
   */
  const pausar = useCallback(() => {
    isRunningRef.current = false;
    setIsRunning(false);

    if (rafIdRef.current) {
      cancelAnimationFrame(rafIdRef.current);
      rafIdRef.current = null;
    }

    lastTimestampRef.current = null;
    acumuladoRef.current = 0;
  }, []);

  /**
   * Reinicia el temporizador con la misma duración o una nueva.
   * @param {number} [minutos] - nueva duración en minutos (1-60). Si no se pasa, usa la duración original.
   */
  const reiniciar = useCallback((minutos) => {
    // Detener si está corriendo
    isRunningRef.current = false;
    setIsRunning(false);

    if (rafIdRef.current) {
      cancelAnimationFrame(rafIdRef.current);
      rafIdRef.current = null;
    }

    lastTimestampRef.current = null;
    acumuladoRef.current = 0;

    const nuevaDuracion = minutos !== undefined
      ? Math.max(
          LIMITS_NUEVOS.TEMPORIZADOR_MIN_MINUTOS,
          Math.min(LIMITS_NUEVOS.TEMPORIZADOR_MAX_MINUTOS, Math.floor(minutos) || 1)
        )
      : duracionClamped;

    const nuevosSegundos = nuevaDuracion * 60;
    segundosRef.current = nuevosSegundos;
    setSegundosRestantes(nuevosSegundos);
  }, [duracionClamped]);

  // Cleanup al desmontar el componente
  useEffect(() => {
    return () => {
      if (rafIdRef.current) {
        cancelAnimationFrame(rafIdRef.current);
      }
    };
  }, []);

  return {
    segundosRestantes,
    isRunning,
    iniciar,
    pausar,
    reiniciar,
    onFinalizar
  };
}

export default useTemporizador;
