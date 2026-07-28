import { db } from '../data/db.js';
import { ATTENDANCE_STATUS, SYNC_STATUS } from '../data/constants.js';

/**
 * Servicio para gestión de asistencia.
 */

const VALID_STATES = Object.values(ATTENDANCE_STATUS);

/**
 * Valida que el estado de asistencia sea válido.
 * @param {string} estado
 */
function validateEstado(estado) {
  if (!estado) {
    throw new Error('El estado de asistencia es requerido');
  }
  if (!VALID_STATES.includes(estado)) {
    throw new Error(`Estado de asistencia inválido. Debe ser: ${VALID_STATES.join(', ')}`);
  }
}

/**
 * Registra la asistencia de un estudiante.
 * - Si ya existe un registro para la misma fecha y estudiante, retorna { exists: true, existingRecord }
 * - Si es nuevo, crea el registro y retorna { exists: false, id }
 * @param {{ estudianteId: string, grupoId: string, fecha: string, estado: string }} data
 * @returns {Promise<{ exists: boolean, id?: string, existingRecord?: Object }>}
 */
export async function recordAttendance({ estudianteId, grupoId, fecha, estado }) {
  if (!estudianteId) {
    throw new Error('El estudiante es requerido');
  }
  if (!grupoId) {
    throw new Error('El grupo es requerido');
  }
  if (!fecha) {
    throw new Error('La fecha es requerida');
  }

  validateEstado(estado);

  // Verificar si ya existe un registro para este estudiante en esta fecha
  const existing = await db.asistencias
    .where('[estudianteId+fecha]')
    .equals([estudianteId, fecha])
    .first();

  if (existing) {
    return { exists: true, existingRecord: existing };
  }

  const now = new Date().toISOString();
  const record = {
    id: crypto.randomUUID(),
    estudianteId,
    grupoId,
    fecha,
    estado,
    createdAt: now,
    updatedAt: now,
    syncStatus: SYNC_STATUS.PENDING
  };

  await db.asistencias.add(record);
  return { exists: false, id: record.id };
}

/**
 * Actualiza un registro de asistencia existente.
 * @param {string} id - ID del registro de asistencia
 * @param {{ estado: string }} data
 */
export async function updateAttendance(id, { estado }) {
  const existing = await db.asistencias.get(id);
  if (!existing) {
    throw new Error('Registro de asistencia no encontrado');
  }

  validateEstado(estado);

  await db.asistencias.update(id, {
    estado,
    updatedAt: new Date().toISOString(),
    syncStatus: SYNC_STATUS.PENDING
  });
}

/**
 * Obtiene todos los registros de asistencia de un grupo en una fecha específica.
 * Usa el índice compuesto [grupoId+fecha].
 * @param {string} groupId
 * @param {string} date - Fecha en formato YYYY-MM-DD
 * @returns {Promise<Array>}
 */
export async function getAttendanceByDate(groupId, date) {
  if (!groupId) {
    throw new Error('El grupo es requerido');
  }
  if (!date) {
    throw new Error('La fecha es requerida');
  }

  return await db.asistencias
    .where('[grupoId+fecha]')
    .equals([groupId, date])
    .toArray();
}

/**
 * Obtiene el historial de asistencia de un grupo por rango de fechas.
 * @param {string} groupId
 * @param {{ startDate: string, endDate: string }} dateRange - Fechas en formato YYYY-MM-DD
 * @returns {Promise<Array>} Registros ordenados por fecha
 */
export async function getAttendanceHistory(groupId, dateRange) {
  if (!groupId) {
    throw new Error('El grupo es requerido');
  }
  if (!dateRange || !dateRange.startDate || !dateRange.endDate) {
    throw new Error('El rango de fechas es requerido (startDate y endDate)');
  }

  const records = await db.asistencias
    .where('[grupoId+fecha]')
    .between(
      [groupId, dateRange.startDate],
      [groupId, dateRange.endDate],
      true, // includeStartDate
      true  // includeEndDate
    )
    .toArray();

  // Ordenar por fecha ascendente
  return records.sort((a, b) => a.fecha.localeCompare(b.fecha));
}

/**
 * Calcula el porcentaje de asistencia de un estudiante.
 * Fórmula: (días con estado 'presente') / (total de días con cualquier registro) × 100
 * @param {string} studentId
 * @returns {Promise<number>} Porcentaje de 0 a 100
 */
export async function calculateAttendancePercentage(studentId) {
  if (!studentId) {
    throw new Error('El estudiante es requerido');
  }

  const records = await db.asistencias
    .where('estudianteId')
    .equals(studentId)
    .toArray();

  if (records.length === 0) {
    return 0;
  }

  const diasPresente = records.filter(r => r.estado === ATTENDANCE_STATUS.PRESENTE).length;
  return Math.round((diasPresente / records.length) * 100);
}

/**
 * Calcula los porcentajes de asistencia de múltiples estudiantes en una sola query.
 * Optimización bulk para evitar N queries individuales.
 * @param {Array<string>} studentIds - IDs de estudiantes
 * @returns {Promise<Object>} Mapa estudianteId → porcentaje (0-100)
 */
export async function calculateBulkAttendancePercentages(studentIds) {
  if (!studentIds || studentIds.length === 0) return {};

  const allRecords = await db.asistencias
    .where('estudianteId')
    .anyOf(studentIds)
    .toArray();

  const percentages = {};
  for (const id of studentIds) {
    const records = allRecords.filter(r => r.estudianteId === id);
    if (records.length === 0) {
      percentages[id] = 0;
    } else {
      const diasPresente = records.filter(r => r.estado === ATTENDANCE_STATUS.PRESENTE).length;
      percentages[id] = Math.round((diasPresente / records.length) * 100);
    }
  }
  return percentages;
}

/**
 * Actualización masiva de asistencia para todos los estudiantes activos de un grupo.
 * Para cada estudiante: si ya tiene registro en la fecha, actualiza; si no, crea uno nuevo.
 * @param {string} groupId
 * @param {string} fecha - Fecha en formato YYYY-MM-DD
 * @param {string} estado - Estado de asistencia (presente, ausente, retardo)
 * @returns {Promise<{ created: number, updated: number }>}
 */
export async function bulkUpdateAttendance(groupId, fecha, estado) {
  if (!groupId) {
    throw new Error('El grupo es requerido');
  }
  if (!fecha) {
    throw new Error('La fecha es requerida');
  }

  validateEstado(estado);

  // Obtener estudiantes activos del grupo
  const students = await db.estudiantes
    .where('grupoId')
    .equals(groupId)
    .and(s => s.activo === true)
    .toArray();

  let created = 0;
  let updated = 0;
  const now = new Date().toISOString();

  for (const student of students) {
    // Verificar si ya existe un registro para esta fecha
    const existing = await db.asistencias
      .where('[estudianteId+fecha]')
      .equals([student.id, fecha])
      .first();

    if (existing) {
      await db.asistencias.update(existing.id, {
        estado,
        updatedAt: now,
        syncStatus: SYNC_STATUS.PENDING
      });
      updated++;
    } else {
      const record = {
        id: crypto.randomUUID(),
        estudianteId: student.id,
        grupoId: groupId,
        fecha,
        estado,
        createdAt: now,
        updatedAt: now,
        syncStatus: SYNC_STATUS.PENDING
      };
      await db.asistencias.add(record);
      created++;
    }
  }

  return { created, updated };
}

/**
 * Verifica si un grupo ya tiene registros de asistencia para una fecha específica.
 * @param {string} groupId
 * @param {string} fecha - Fecha en formato YYYY-MM-DD
 * @returns {Promise<{ hasRecords: boolean, records: Array }>}
 */
export async function checkExistingAttendance(groupId, fecha) {
  if (!groupId) {
    throw new Error('El grupo es requerido');
  }
  if (!fecha) {
    throw new Error('La fecha es requerida');
  }

  const records = await db.asistencias
    .where('[grupoId+fecha]')
    .equals([groupId, fecha])
    .toArray();

  return {
    hasRecords: records.length > 0,
    records
  };
}
