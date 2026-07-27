import { db } from '../data/db.js';
import { LIMITS_NUEVOS, SYNC_STATUS } from '../data/constants.js';

/**
 * Servicio para el Modo Clase en Vivo.
 * Selector aleatorio sin repetición (Fisher-Yates) y
 * persistencia de sesiones con historial limitado a últimos 10 registros.
 */

/**
 * Genera un ID único. Usa crypto.randomUUID() si está disponible,
 * o un fallback basado en timestamp + random.
 * @returns {string}
 */
function generarId() {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) {
    return crypto.randomUUID();
  }
  return Date.now().toString(36) + Math.random().toString(36).substr(2);
}

/**
 * Selecciona un estudiante aleatorio excluyendo los ya seleccionados en la ronda.
 * Implementa el enfoque Fisher-Yates: filtra disponibles y elige un índice al azar.
 * Retorna null cuando todos los estudiantes han sido seleccionados (ronda completa).
 *
 * @param {Array<string>} estudianteIds - IDs de todos los estudiantes del grupo
 * @param {Array<string>} excluidos - IDs ya seleccionados en esta ronda
 * @returns {string|null} ID del estudiante seleccionado o null si ronda completa
 */
export function seleccionarAleatorio(estudianteIds, excluidos) {
  if (!Array.isArray(estudianteIds)) {
    throw new Error('La lista de estudiantes es requerida');
  }
  if (!Array.isArray(excluidos)) {
    throw new Error('La lista de excluidos es requerida');
  }

  const disponibles = estudianteIds.filter(id => !excluidos.includes(id));

  if (disponibles.length === 0) {
    return null;
  }

  const indice = Math.floor(Math.random() * disponibles.length);
  return disponibles[indice];
}

/**
 * Guarda la sesión de clase en vivo en IndexedDB.
 * Almacena la sesión con datos del grupo y fecha, manteniendo solo
 * los últimos 10 registros en el historial de la sesión.
 * También persiste los registros individuales de stickers/participación
 * en la tabla conductaRegistros.
 *
 * @param {Array} registrosSesion - Registros de la sesión (stickers, participaciones)
 * @param {string} grupoId - ID del grupo
 * @returns {Promise<string>} ID de la sesión guardada
 */
export async function guardarSesionClaseVivo(registrosSesion, grupoId) {
  if (!grupoId) {
    throw new Error('El grupo es requerido');
  }
  if (!Array.isArray(registrosSesion)) {
    throw new Error('Los registros de sesión son requeridos');
  }

  try {
    const id = generarId();
    const ahora = new Date();
    const fecha = ahora.toISOString().substring(0, 10);

    // Limitar historial a últimos 10 registros
    const registrosLimitados = registrosSesion.slice(-LIMITS_NUEVOS.MAX_HISTORIAL_SESION);

    const sesion = {
      id,
      grupoId,
      fecha,
      horaInicio: registrosSesion.length > 0 ? registrosSesion[0].fechaHora || ahora.toISOString() : ahora.toISOString(),
      horaFin: ahora.toISOString(),
      registros: registrosLimitados
    };

    await db.sesionesClaseVivo.add(sesion);

    // Persistir registros individuales en conductaRegistros
    for (const registro of registrosSesion) {
      if (registro.estudianteId && registro.tipoStickerId) {
        const conductaRegistro = {
          id: generarId(),
          estudianteId: registro.estudianteId,
          grupoId,
          tipoStickerId: registro.tipoStickerId,
          categoria: registro.categoria || 'participacion',
          esPositivo: registro.esPositivo !== undefined ? registro.esPositivo : true,
          fechaHora: registro.fechaHora || ahora.toISOString(),
          syncStatus: SYNC_STATUS.PENDING
        };
        await db.conductaRegistros.add(conductaRegistro);
      }
    }

    return id;
  } catch (cause) {
    throw new Error('No se pudo guardar la sesión de clase en vivo. Intente nuevamente.', { cause });
  }
}
