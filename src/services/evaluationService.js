import { db } from '../data/db.js';
import { LIMITS, SYNC_STATUS } from '../data/constants.js';

/**
 * Servicio CRUD para gestión de evaluaciones.
 */

/**
 * Crea una nueva evaluación dentro de un tema.
 * @param {{ temaId: string, nombre: string, fecha: string, concepto?: string|null, ponderacion?: number|null, periodoId?: string|null, areaEvaluacionId?: string|null, tipoEvaluacion?: string, rubricaId?: string|null }} data
 * @returns {Promise<string>} ID de la evaluación creada
 */
export async function createEvaluation({ temaId, nombre, fecha, concepto = null, ponderacion = null, periodoId = null, areaEvaluacionId = null, tipoEvaluacion = 'numerica', rubricaId = null }) {
  if (!temaId) {
    throw new Error('El tema es requerido');
  }
  if (!nombre || nombre.trim().length === 0) {
    throw new Error('El nombre de la evaluación es requerido');
  }
  if (nombre.trim().length > LIMITS.MAX_EVALUATION_NAME_LENGTH) {
    throw new Error(`El nombre de la evaluación no puede exceder ${LIMITS.MAX_EVALUATION_NAME_LENGTH} caracteres`);
  }
  if (!fecha) {
    throw new Error('La fecha de la evaluación es requerida');
  }

  if (ponderacion !== null && ponderacion !== undefined) {
    if (!Number.isInteger(ponderacion) || ponderacion < LIMITS.MIN_WEIGHT || ponderacion > LIMITS.MAX_WEIGHT) {
      throw new Error(`La ponderación debe ser un entero entre ${LIMITS.MIN_WEIGHT} y ${LIMITS.MAX_WEIGHT}`);
    }
  }

  // Normalizar tipoEvaluacion: default a 'numerica' si no es válido
  const tipoValido = tipoEvaluacion === 'rubrica' ? 'rubrica' : 'numerica';

  // Si es numérica, rubricaId debe ser null
  const rubricaIdFinal = tipoValido === 'numerica' ? null : (rubricaId || null);

  const now = new Date().toISOString();
  const evaluation = {
    id: crypto.randomUUID(),
    temaId,
    nombre: nombre.trim(),
    fecha,
    concepto: concepto ? concepto.trim() : null,
    ponderacion: ponderacion || null,
    periodoId: periodoId || null,
    areaEvaluacionId: areaEvaluacionId || null,
    tipoEvaluacion: tipoValido,
    rubricaId: rubricaIdFinal,
    createdAt: now,
    updatedAt: now,
    syncStatus: SYNC_STATUS.PENDING
  };

  await db.evaluaciones.add(evaluation);
  return evaluation.id;
}

/**
 * Actualiza una evaluación existente.
 * @param {string} id
 * @param {{ nombre?: string, fecha?: string, ponderacion?: number|null, periodoId?: string|null, tipoEvaluacion?: string, rubricaId?: string|null }} data
 * @returns {Promise<{ requiresConfirmation?: boolean, message?: string }>} Resultado de la actualización
 */
export async function updateEvaluation(id, { nombre, fecha, ponderacion, periodoId, areaEvaluacionId, tipoEvaluacion, rubricaId }) {
  const existing = await db.evaluaciones.get(id);
  if (!existing) {
    throw new Error('Evaluación no encontrada');
  }

  const updates = { updatedAt: new Date().toISOString(), syncStatus: SYNC_STATUS.PENDING };

  if (nombre !== undefined) {
    if (!nombre || nombre.trim().length === 0) {
      throw new Error('El nombre de la evaluación es requerido');
    }
    if (nombre.trim().length > LIMITS.MAX_EVALUATION_NAME_LENGTH) {
      throw new Error(`El nombre de la evaluación no puede exceder ${LIMITS.MAX_EVALUATION_NAME_LENGTH} caracteres`);
    }
    updates.nombre = nombre.trim();
  }

  if (fecha !== undefined) {
    if (!fecha) {
      throw new Error('La fecha de la evaluación es requerida');
    }
    updates.fecha = fecha;
  }

  if (ponderacion !== undefined) {
    if (ponderacion !== null) {
      if (!Number.isInteger(ponderacion) || ponderacion < LIMITS.MIN_WEIGHT || ponderacion > LIMITS.MAX_WEIGHT) {
        throw new Error(`La ponderación debe ser un entero entre ${LIMITS.MIN_WEIGHT} y ${LIMITS.MAX_WEIGHT}`);
      }
    }
    updates.ponderacion = ponderacion;
  }

  if (periodoId !== undefined) {
    updates.periodoId = periodoId;
  }

  if (areaEvaluacionId !== undefined) {
    updates.areaEvaluacionId = areaEvaluacionId;
  }

  // Manejar cambio de tipo de evaluación
  if (tipoEvaluacion !== undefined) {
    const tipoValido = tipoEvaluacion === 'rubrica' ? 'rubrica' : 'numerica';

    // Verificar si se cambia de 'rubrica' a 'numerica' con calificaciones existentes
    if (existing.tipoEvaluacion === 'rubrica' && tipoValido === 'numerica') {
      const hasGrades = await checkEvaluationHasGrades(id);
      if (hasGrades) {
        return {
          requiresConfirmation: true,
          message: 'Esta evaluación tiene calificaciones registradas. Al cambiar a numérica directa, las calificaciones existentes se mantendrán pero el método de registro cambiará.'
        };
      }
    }

    updates.tipoEvaluacion = tipoValido;

    // Si cambia a numérica, limpiar rubricaId
    if (tipoValido === 'numerica') {
      updates.rubricaId = null;
    }
  }

  // Manejar rubricaId
  if (rubricaId !== undefined) {
    // Solo permitir rubricaId si el tipo es 'rubrica'
    const tipoFinal = updates.tipoEvaluacion || existing.tipoEvaluacion;
    updates.rubricaId = tipoFinal === 'rubrica' ? (rubricaId || null) : null;
  }

  await db.evaluaciones.update(id, updates);

  // ── Sync linked calendar event ────────────────────────────────────────────
  // If nombre or fecha changed, update ALL eventosCalendario records that reference this evaluación
  // (handles potential duplicates from legacy bridge bug)
  if (updates.nombre || updates.fecha) {
    try {
      const linkedEvents = await db.eventosCalendario
        .where('evaluacionId')
        .equals(id)
        .toArray();

      if (linkedEvents.length > 1) {
        // Cleanup duplicates: keep only the first, delete the rest
        for (let i = 1; i < linkedEvents.length; i++) {
          await db.eventosCalendario.delete(linkedEvents[i].id);
        }
      }

      if (linkedEvents.length > 0) {
        const eventUpdates = { updatedAt: new Date().toISOString() };
        if (updates.nombre) eventUpdates.nombre = updates.nombre;
        if (updates.fecha) eventUpdates.fecha = updates.fecha;
        await db.eventosCalendario.update(linkedEvents[0].id, eventUpdates);
      }
    } catch {
      // Non-blocking: calendar sync failure shouldn't break evaluation update
    }
  }

  return {};
}

/**
 * Actualiza una evaluación confirmando el cambio de tipo (después de que el usuario acepta el diálogo).
 * @param {string} id
 * @param {{ nombre?: string, fecha?: string, ponderacion?: number|null, tipoEvaluacion?: string, rubricaId?: string|null }} data
 * @returns {Promise<void>}
 */
export async function updateEvaluationConfirmed(id, { nombre, fecha, ponderacion, tipoEvaluacion, rubricaId }) {
  const existing = await db.evaluaciones.get(id);
  if (!existing) {
    throw new Error('Evaluación no encontrada');
  }

  const updates = { updatedAt: new Date().toISOString(), syncStatus: SYNC_STATUS.PENDING };

  if (nombre !== undefined) {
    if (!nombre || nombre.trim().length === 0) {
      throw new Error('El nombre de la evaluación es requerido');
    }
    if (nombre.trim().length > LIMITS.MAX_EVALUATION_NAME_LENGTH) {
      throw new Error(`El nombre de la evaluación no puede exceder ${LIMITS.MAX_EVALUATION_NAME_LENGTH} caracteres`);
    }
    updates.nombre = nombre.trim();
  }

  if (fecha !== undefined) {
    if (!fecha) {
      throw new Error('La fecha de la evaluación es requerida');
    }
    updates.fecha = fecha;
  }

  if (ponderacion !== undefined) {
    if (ponderacion !== null) {
      if (!Number.isInteger(ponderacion) || ponderacion < LIMITS.MIN_WEIGHT || ponderacion > LIMITS.MAX_WEIGHT) {
        throw new Error(`La ponderación debe ser un entero entre ${LIMITS.MIN_WEIGHT} y ${LIMITS.MAX_WEIGHT}`);
      }
    }
    updates.ponderacion = ponderacion;
  }

  if (tipoEvaluacion !== undefined) {
    updates.tipoEvaluacion = tipoEvaluacion === 'rubrica' ? 'rubrica' : 'numerica';
    if (updates.tipoEvaluacion === 'numerica') {
      updates.rubricaId = null;
    }
  }

  if (rubricaId !== undefined) {
    const tipoFinal = updates.tipoEvaluacion || existing.tipoEvaluacion;
    updates.rubricaId = tipoFinal === 'rubrica' ? (rubricaId || null) : null;
  }

  await db.evaluaciones.update(id, updates);
}

/**
 * Verifica si una evaluación tiene calificaciones registradas.
 * @param {string} evaluationId
 * @returns {Promise<boolean>} true si existen calificaciones para esta evaluación
 */
export async function checkEvaluationHasGrades(evaluationId) {
  const count = await db.calificaciones
    .where('evaluacionId')
    .equals(evaluationId)
    .count();
  return count > 0;
}

/**
 * Elimina una evaluación y sus calificaciones asociadas.
 * @param {string} id
 * @returns {Promise<{ calificacionesEliminadas: number }>}
 */
export async function deleteEvaluation(id) {
  const existing = await db.evaluaciones.get(id);
  if (!existing) {
    throw new Error('Evaluación no encontrada');
  }

  // Contar calificaciones asociadas
  const calificacionesCount = await db.calificaciones
    .where('evaluacionId')
    .equals(id)
    .count();

  // Eliminar calificaciones asociadas
  await db.calificaciones
    .where('evaluacionId')
    .equals(id)
    .delete();

  // Eliminar evento de calendario vinculado (si existe)
  try {
    const linkedEvent = await db.eventosCalendario
      .where('evaluacionId')
      .equals(id)
      .first();
    if (linkedEvent) {
      await db.eventosCalendario.delete(linkedEvent.id);
    }
  } catch { /* non-blocking */ }

  // Eliminar la evaluación
  await db.evaluaciones.delete(id);

  return { calificacionesEliminadas: calificacionesCount };
}

/**
 * Obtiene todas las evaluaciones de un tema.
 * @param {string} topicId
 * @returns {Promise<Array>}
 */
export async function getEvaluationsByTopic(topicId) {
  return await db.evaluaciones
    .where('temaId')
    .equals(topicId)
    .toArray();
}

/**
 * Obtiene una evaluación por ID.
 * @param {string} id
 * @returns {Promise<Object>}
 */
export async function getEvaluationById(id) {
  const evaluation = await db.evaluaciones.get(id);
  if (!evaluation) {
    throw new Error('Evaluación no encontrada');
  }
  return evaluation;
}

/**
 * Obtiene la suma de ponderaciones de todas las evaluaciones de un tema.
 * @param {string} topicId
 * @returns {Promise<number>}
 */
export async function getWeightSum(topicId) {
  const evaluations = await db.evaluaciones
    .where('temaId')
    .equals(topicId)
    .toArray();

  return evaluations.reduce((sum, ev) => sum + (ev.ponderacion || 0), 0);
}
