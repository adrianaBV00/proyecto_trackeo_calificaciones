import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../data/db.js';

/**
 * Hook reactivo que consulta el estado BAP (activo) de una lista de estudiantes.
 * Retorna un mapa { [estudianteId]: number } con la cantidad de etiquetas BAP activas.
 * @param {string[]} estudianteIds - Array de IDs de estudiantes
 * @returns {Object.<string, number>} Mapa de estudianteId → cantidad de BAP activas
 */
export function useBAPStatus(estudianteIds = []) {
  const bapMap = useLiveQuery(
    async () => {
      if (!estudianteIds || estudianteIds.length === 0) return {};

      const registros = await db.bapRegistros
        .where('activo')
        .equals(1)
        .toArray();

      const mapa = {};
      for (const reg of registros) {
        if (estudianteIds.includes(reg.estudianteId)) {
          mapa[reg.estudianteId] = (mapa[reg.estudianteId] || 0) + 1;
        }
      }
      return mapa;
    },
    [estudianteIds.join(',')],
    {}
  );

  return bapMap;
}
