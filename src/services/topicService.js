import { db } from '../data/db.js';
import { LIMITS, SYNC_STATUS } from '../data/constants.js';

/**
 * Servicio CRUD para gestión de temas.
 */

/**
 * Crea un nuevo tema asociado a un grupo.
 * @param {{ grupoId: string, nombre: string, asignaturaId?: number|string }} data
 * @returns {Promise<string>} ID del tema creado
 */
export async function createTopic({ grupoId, nombre, asignaturaId }) {
  if (!grupoId) {
    throw new Error('El grupo es requerido');
  }
  if (!nombre || nombre.trim().length === 0) {
    throw new Error('El nombre del tema es requerido');
  }
  if (nombre.trim().length > LIMITS.MAX_TOPIC_NAME_LENGTH) {
    throw new Error(`El nombre del tema no puede exceder ${LIMITS.MAX_TOPIC_NAME_LENGTH} caracteres`);
  }

  // Verificar límite de 50 temas por grupo
  const topicCount = await db.temas
    .where('grupoId')
    .equals(grupoId)
    .count();

  if (topicCount >= LIMITS.MAX_TOPICS_PER_GROUP) {
    throw new Error(`No se pueden crear más de ${LIMITS.MAX_TOPICS_PER_GROUP} temas por grupo`);
  }

  const now = new Date().toISOString();
  const topic = {
    id: crypto.randomUUID(),
    grupoId,
    nombre: nombre.trim(),
    asignaturaId: asignaturaId ? Number(asignaturaId) : null,
    createdAt: now,
    updatedAt: now,
    syncStatus: SYNC_STATUS.PENDING
  };

  await db.temas.add(topic);
  return topic.id;
}

/**
 * Actualiza un tema existente.
 * @param {string} id
 * @param {{ nombre?: string, asignaturaId?: number|string|null }} data
 */
export async function updateTopic(id, { nombre, asignaturaId }) {
  const existing = await db.temas.get(id);
  if (!existing) {
    throw new Error('Tema no encontrado');
  }

  const updates = { updatedAt: new Date().toISOString(), syncStatus: SYNC_STATUS.PENDING };

  if (nombre !== undefined) {
    if (!nombre || nombre.trim().length === 0) {
      throw new Error('El nombre del tema es requerido');
    }
    if (nombre.trim().length > LIMITS.MAX_TOPIC_NAME_LENGTH) {
      throw new Error(`El nombre del tema no puede exceder ${LIMITS.MAX_TOPIC_NAME_LENGTH} caracteres`);
    }
    updates.nombre = nombre.trim();
  }

  if (asignaturaId !== undefined) {
    updates.asignaturaId = asignaturaId ? Number(asignaturaId) : null;
  }

  await db.temas.update(id, updates);
}

/**
 * Elimina un tema y retorna información de las evaluaciones y calificaciones asociadas.
 * Se deben eliminar evaluaciones y calificaciones asociadas.
 * @param {string} id
 * @returns {Promise<{ evaluacionesEliminadas: number, calificacionesEliminadas: number }>}
 */
export async function deleteTopic(id) {
  const existing = await db.temas.get(id);
  if (!existing) {
    throw new Error('Tema no encontrado');
  }

  // Contar evaluaciones asociadas
  const evaluaciones = await db.evaluaciones
    .where('temaId')
    .equals(id)
    .toArray();

  // Contar calificaciones asociadas al tema
  const calificaciones = await db.calificaciones
    .where('temaId')
    .equals(id)
    .count();

  // Eliminar calificaciones del tema
  await db.calificaciones
    .where('temaId')
    .equals(id)
    .delete();

  // Eliminar evaluaciones del tema
  await db.evaluaciones
    .where('temaId')
    .equals(id)
    .delete();

  // Eliminar el tema
  await db.temas.delete(id);

  return {
    evaluacionesEliminadas: evaluaciones.length,
    calificacionesEliminadas: calificaciones
  };
}

/**
 * Obtiene todos los temas de un grupo.
 * @param {string} groupId
 * @returns {Promise<Array>}
 */
export async function getTopicsByGroup(groupId) {
  return await db.temas
    .where('grupoId')
    .equals(groupId)
    .toArray();
}

/**
 * Obtiene un tema por ID.
 * @param {string} id
 * @returns {Promise<Object>}
 */
export async function getTopicById(id) {
  const topic = await db.temas.get(id);
  if (!topic) {
    throw new Error('Tema no encontrado');
  }
  return topic;
}

/**
 * Obtiene la cantidad de temas en un grupo.
 * @param {string} groupId
 * @returns {Promise<number>}
 */
export async function getTopicCount(groupId) {
  return await db.temas
    .where('grupoId')
    .equals(groupId)
    .count();
}

/**
 * Obtiene todos los temas (sin filtrar por grupo).
 * @returns {Promise<Array>}
 */
export async function getAllTopics() {
  return await db.temas.toArray();
}

/**
 * Crea un nuevo tema asociado a una asignatura (para el Centro de Configuración).
 * @param {{ nombre: string, asignaturaId: number|string }} data
 * @returns {Promise<string>} ID del tema creado
 */
export async function createTopicWithAsignatura({ nombre, asignaturaId }) {
  if (!nombre || nombre.trim().length === 0) {
    throw new Error('El nombre del tema es requerido');
  }
  if (nombre.trim().length < 2) {
    throw new Error('El nombre del tema debe tener al menos 2 caracteres');
  }
  if (nombre.trim().length > LIMITS.MAX_TOPIC_NAME_LENGTH) {
    throw new Error(`El nombre del tema no puede exceder ${LIMITS.MAX_TOPIC_NAME_LENGTH} caracteres`);
  }
  if (!asignaturaId) {
    throw new Error('La asignatura es requerida');
  }

  const now = new Date().toISOString();
  const topic = {
    id: crypto.randomUUID(),
    grupoId: null,
    asignaturaId: Number(asignaturaId),
    nombre: nombre.trim(),
    createdAt: now,
    updatedAt: now,
    syncStatus: SYNC_STATUS.PENDING
  };

  await db.temas.add(topic);
  return topic.id;
}

/**
 * Obtiene temas agrupados por asignaturaId.
 * Temas sin asignatura se agrupan bajo la clave "null".
 * @returns {Promise<Record<string, Array>>}
 */
export async function getTopicsGroupedByAsignatura() {
  const temas = await db.temas.toArray();
  const grouped = {};

  for (const tema of temas) {
    const key = tema.asignaturaId != null ? String(tema.asignaturaId) : 'null';
    if (!grouped[key]) {
      grouped[key] = [];
    }
    grouped[key].push(tema);
  }

  return grouped;
}
