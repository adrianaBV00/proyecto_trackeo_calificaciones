import { useState, useCallback } from 'react';
import { seleccionarAleatorio } from '../services/modoClaseVivoService.js';

/**
 * Hook para selección aleatoria de estudiantes sin repetición dentro de una ronda.
 * Envuelve la función seleccionarAleatorio del servicio con estado de React.
 *
 * Flujo:
 * 1. seleccionar() → elige un estudiante no seleccionado previamente en la ronda
 * 2. El estudiante se agrega a la lista de excluidos
 * 3. Cuando todos han sido seleccionados, rondaCompleta = true
 * 4. reiniciarRonda() → limpia excluidos y seleccionado, permite nueva ronda
 *
 * @param {Array<string>} estudianteIds - IDs de los estudiantes del grupo
 * @returns {{
 *   seleccionado: string|null,
 *   excluidos: string[],
 *   seleccionar: Function,
 *   reiniciarRonda: Function,
 *   rondaCompleta: boolean
 * }}
 */
export function useSelectorAleatorio(estudianteIds) {
  const [seleccionado, setSeleccionado] = useState(null);
  const [excluidos, setExcluidos] = useState([]);

  const rondaCompleta = estudianteIds.length > 0 && excluidos.length >= estudianteIds.length;

  /**
   * Selecciona el siguiente estudiante aleatorio de los disponibles.
   * No hace nada si la ronda ya está completa o no hay estudiantes.
   */
  const seleccionar = useCallback(() => {
    if (!estudianteIds || estudianteIds.length === 0) {
      return;
    }

    const resultado = seleccionarAleatorio(estudianteIds, excluidos);

    if (resultado !== null) {
      setSeleccionado(resultado);
      setExcluidos(prev => [...prev, resultado]);
    }
  }, [estudianteIds, excluidos]);

  /**
   * Reinicia la ronda: limpia seleccionado y excluidos para comenzar de nuevo.
   */
  const reiniciarRonda = useCallback(() => {
    setSeleccionado(null);
    setExcluidos([]);
  }, []);

  return {
    seleccionado,
    excluidos,
    seleccionar,
    reiniciarRonda,
    rondaCompleta
  };
}

export default useSelectorAleatorio;
