import { useState, useCallback, useRef, useEffect } from 'react';

/**
 * Hook para manejar acciones de deshacer con timeout configurable.
 * Muestra un indicador durante el período de gracia y ejecuta la acción
 * de deshacer si el usuario confirma antes del timeout.
 *
 * Flujo:
 * 1. triggerUndo(actionData) → muestra UI de undo, inicia timer
 * 2. Si el usuario llama cancelUndo() antes del timeout → ejecuta onUndo(actionData), oculta UI
 * 3. Si el timer expira → la acción queda confirmada (no se deshace), oculta UI
 *
 * @param {Function} onUndo - callback que se ejecuta al deshacer (recibe actionData)
 * @param {number} [timeoutMs=5000] - duración del período de gracia en ms
 * @returns {{ showUndo: boolean, triggerUndo: Function, cancelUndo: Function }}
 */
export function useUndoAction(onUndo, timeoutMs = 5000) {
  const [showUndo, setShowUndo] = useState(false);
  const timerRef = useRef(null);
  const actionDataRef = useRef(null);
  const onUndoRef = useRef(onUndo);

  // Mantener referencia actualizada del callback sin causar re-renders
  useEffect(() => {
    onUndoRef.current = onUndo;
  }, [onUndo]);

  // Limpiar timer al desmontar
  useEffect(() => {
    return () => {
      if (timerRef.current) {
        clearTimeout(timerRef.current);
      }
    };
  }, []);

  /**
   * Inicia el período de gracia para deshacer.
   * Muestra la UI de undo y comienza el timer de auto-dismiss.
   * @param {*} actionData - datos de la acción que se podría deshacer
   */
  const triggerUndo = useCallback((actionData) => {
    // Si ya hay un timer activo, limpiarlo primero
    if (timerRef.current) {
      clearTimeout(timerRef.current);
    }

    actionDataRef.current = actionData;
    setShowUndo(true);

    timerRef.current = setTimeout(() => {
      setShowUndo(false);
      actionDataRef.current = null;
      timerRef.current = null;
    }, timeoutMs);
  }, [timeoutMs]);

  /**
   * El usuario confirma deshacer la acción.
   * Ejecuta el callback onUndo con los datos almacenados y oculta la UI.
   */
  const cancelUndo = useCallback(() => {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }

    if (onUndoRef.current && actionDataRef.current !== undefined) {
      onUndoRef.current(actionDataRef.current);
    }

    actionDataRef.current = null;
    setShowUndo(false);
  }, []);

  return { showUndo, triggerUndo, cancelUndo };
}

export default useUndoAction;
