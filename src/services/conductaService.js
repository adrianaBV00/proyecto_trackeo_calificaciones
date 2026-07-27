import { db } from '../data/db.js';
import { CATEGORIA_STICKER, SYNC_STATUS } from '../data/constants.js';

/**
 * Servicio para gestión de conducta y participación.
 * Registro rápido de stickers (<300ms), deshacer dentro de 5s,
 * contadores diarios e historial de 30 días.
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
 * Registra un sticker de conducta o participación para un estudiante.
 * El registro se almacena en IndexedDB con timestamp para sincronización posterior.
 * No requiere formularios ni confirmación, diseñado para <300ms.
 *
 * @param {Object} registro - Datos del sticker
 * @param {string} registro.estudianteId - ID del estudiante
 * @param {string} registro.grupoId - ID del grupo
 * @param {string} registro.tipoSticker - ID del tipo de sticker
 * @param {string} registro.categoria - 'conducta' o 'participacion'
 * @returns {Promise<string>} ID del registro creado
 */
export async function registrarSticker(registro) {
  const { estudianteId, grupoId, tipoSticker, categoria } = registro;

  if (!estudianteId) {
    throw new Error('El estudiante es requerido');
  }
  if (!grupoId) {
    throw new Error('El grupo es requerido');
  }
  if (!tipoSticker) {
    throw new Error('El tipo de sticker es requerido');
  }
  if (!categoria) {
    throw new Error('La categoría es requerida');
  }
  if (!CATEGORIA_STICKER.includes(categoria)) {
    throw new Error(`Categoría inválida. Debe ser: ${CATEGORIA_STICKER.join(', ')}`);
  }

  // Buscar el tipo de sticker para obtener esPositivo
  const tipoStickerObj = await db.tiposSticker.get(tipoSticker);
  const esPositivo = tipoStickerObj ? tipoStickerObj.esPositivo : true;

  const id = generarId();
  const now = new Date().toISOString();

  const record = {
    id,
    estudianteId,
    grupoId,
    tipoStickerId: tipoSticker,
    categoria,
    esPositivo,
    fechaHora: now,
    syncStatus: SYNC_STATUS.PENDING
  };

  try {
    await db.conductaRegistros.add(record);
    return id;
  } catch (cause) {
    throw new Error('No se pudo guardar el registro de sticker. Intente nuevamente.', { cause });
  }
}

/**
 * Deshace (elimina) un registro de sticker por su ID.
 * Diseñado para usarse dentro de los 5 segundos posteriores al registro.
 *
 * @param {string} registroId - ID del registro a eliminar
 * @returns {Promise<void>}
 */
export async function deshacerSticker(registroId) {
  if (!registroId) {
    throw new Error('El ID del registro es requerido');
  }

  try {
    const existing = await db.conductaRegistros.get(registroId);
    if (!existing) {
      throw new Error('Registro no encontrado');
    }

    await db.conductaRegistros.delete(registroId);
  } catch (cause) {
    if (cause.message === 'Registro no encontrado') {
      throw cause;
    }
    throw new Error('No se pudo deshacer el registro. Intente nuevamente.', { cause });
  }
}

/**
 * Obtiene los contadores de stickers positivos y negativos de un estudiante
 * para un día calendario específico (00:00 a 23:59 hora local).
 *
 * @param {string} estudianteId - ID del estudiante
 * @param {string} fecha - Fecha en formato YYYY-MM-DD
 * @returns {Promise<{positivos: number, negativos: number}>}
 */
export async function obtenerContadoresDia(estudianteId, fecha) {
  if (!estudianteId) {
    throw new Error('El estudiante es requerido');
  }
  if (!fecha) {
    throw new Error('La fecha es requerida');
  }

  try {
    // Obtener todos los registros del estudiante y filtrar por fecha
    const registros = await db.conductaRegistros
      .where('estudianteId')
      .equals(estudianteId)
      .toArray();

    // Filtrar por fecha (fechaHora empieza con la fecha dada)
    const registrosDia = registros.filter(r => r.fechaHora.startsWith(fecha));

    let positivos = 0;
    let negativos = 0;

    for (const registro of registrosDia) {
      // Usar campo esPositivo almacenado en el registro
      if (registro.esPositivo !== undefined) {
        if (registro.esPositivo) {
          positivos++;
        } else {
          negativos++;
        }
      } else {
        // Fallback: buscar en tiposSticker
        const tipo = await db.tiposSticker.get(registro.tipoStickerId);
        if (tipo && tipo.esPositivo) {
          positivos++;
        } else {
          negativos++;
        }
      }
    }

    return { positivos, negativos };
  } catch (cause) {
    throw new Error('No se pudieron obtener los contadores del día. Intente nuevamente.', { cause });
  }
}

/**
 * Obtiene el historial de conducta y participación de un estudiante
 * agrupado por día para los últimos N días.
 *
 * @param {string} estudianteId - ID del estudiante
 * @param {number} [dias=30] - Últimos N días a consultar
 * @returns {Promise<Array<{fecha: string, positivos: number, negativos: number, registros: Array}>>}
 */
export async function obtenerHistorial(estudianteId, dias = 30) {
  if (!estudianteId) {
    throw new Error('El estudiante es requerido');
  }
  if (dias < 1) {
    throw new Error('El número de días debe ser al menos 1');
  }

  try {
    // Calcular la fecha límite (hace N días)
    const hoy = new Date();
    const fechaLimite = new Date(hoy);
    fechaLimite.setDate(fechaLimite.getDate() - dias);
    const fechaLimiteISO = fechaLimite.toISOString();

    // Obtener registros del estudiante
    const registros = await db.conductaRegistros
      .where('estudianteId')
      .equals(estudianteId)
      .toArray();

    // Filtrar por rango de fechas (últimos N días)
    const registrosFiltrados = registros.filter(r => r.fechaHora >= fechaLimiteISO);

    // Agrupar por día
    const porDia = {};

    for (const registro of registrosFiltrados) {
      const fecha = registro.fechaHora.substring(0, 10); // YYYY-MM-DD

      if (!porDia[fecha]) {
        porDia[fecha] = { fecha, positivos: 0, negativos: 0, registros: [] };
      }

      if (registro.esPositivo !== undefined) {
        if (registro.esPositivo) {
          porDia[fecha].positivos++;
        } else {
          porDia[fecha].negativos++;
        }
      } else {
        // Fallback si esPositivo no está almacenado
        porDia[fecha].negativos++;
      }

      porDia[fecha].registros.push(registro);
    }

    // Convertir a array y ordenar por fecha descendente
    const historial = Object.values(porDia).sort((a, b) => b.fecha.localeCompare(a.fecha));

    return historial;
  } catch (cause) {
    throw new Error('No se pudo obtener el historial. Intente nuevamente.', { cause });
  }
}
