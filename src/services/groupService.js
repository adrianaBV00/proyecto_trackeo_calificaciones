import { db } from '../data/db.js';
import { GRADOS, LIMITS, SYNC_STATUS } from '../data/constants.js';

/**
 * Servicio CRUD para gestión de grupos.
 */

/**
 * Crea un nuevo grupo.
 * @param {{ nombre: string, grado: string, cicloEscolarId?: number }} data
 * @returns {Promise<string>} ID del grupo creado
 */
export async function createGroup({ nombre, grado, cicloEscolarId }) {
  if (!nombre || nombre.trim().length === 0) {
    throw new Error('El nombre del grupo es requerido');
  }
  if (nombre.trim().length > LIMITS.MAX_GROUP_NAME_LENGTH) {
    throw new Error(`El nombre del grupo no puede exceder ${LIMITS.MAX_GROUP_NAME_LENGTH} caracteres`);
  }
  if (!GRADOS.includes(grado)) {
    throw new Error(`El grado debe ser uno de: ${GRADOS.join(', ')}`);
  }

  const now = new Date().toISOString();
  const group = {
    id: crypto.randomUUID(),
    nombre: nombre.trim(),
    grado,
    createdAt: now,
    updatedAt: now,
    syncStatus: SYNC_STATUS.PENDING
  };

  // Attach optional cicloEscolarId if provided
  if (cicloEscolarId !== undefined && cicloEscolarId !== null) {
    group.cicloEscolarId = cicloEscolarId;
  }

  await db.grupos.add(group);
  return group.id;
}

/**
 * Actualiza un grupo existente.
 * @param {string} id
 * @param {{ nombre?: string, grado?: string }} data
 */
export async function updateGroup(id, { nombre, grado }) {
  const existing = await db.grupos.get(id);
  if (!existing) {
    throw new Error('Grupo no encontrado');
  }

  const updates = { updatedAt: new Date().toISOString(), syncStatus: SYNC_STATUS.PENDING };

  if (nombre !== undefined) {
    if (!nombre || nombre.trim().length === 0) {
      throw new Error('El nombre del grupo es requerido');
    }
    if (nombre.trim().length > LIMITS.MAX_GROUP_NAME_LENGTH) {
      throw new Error(`El nombre del grupo no puede exceder ${LIMITS.MAX_GROUP_NAME_LENGTH} caracteres`);
    }
    updates.nombre = nombre.trim();
  }

  if (grado !== undefined) {
    if (!GRADOS.includes(grado)) {
      throw new Error(`El grado debe ser uno de: ${GRADOS.join(', ')}`);
    }
    updates.grado = grado;
  }

  await db.grupos.update(id, updates);
}

/**
 * Elimina un grupo (soft delete). Retorna la cantidad de estudiantes afectados.
 * @param {string} id
 * @returns {Promise<number>} Cantidad de estudiantes activos en el grupo
 */
export async function deleteGroup(id) {
  const existing = await db.grupos.get(id);
  if (!existing) {
    throw new Error('Grupo no encontrado');
  }

  const activeStudents = await db.estudiantes
    .where('grupoId')
    .equals(id)
    .and(s => s.activo === true)
    .count();

  await db.grupos.delete(id);

  return activeStudents;
}

/**
 * Obtiene todos los grupos.
 * @returns {Promise<Array>}
 */
export async function getGroups() {
  return await db.grupos.toArray();
}

/**
 * Obtiene un grupo por ID.
 * @param {string} id
 * @returns {Promise<Object|undefined>}
 */
export async function getGroupById(id) {
  const group = await db.grupos.get(id);
  if (!group) {
    throw new Error('Grupo no encontrado');
  }
  return group;
}

/**
 * Obtiene la cantidad de estudiantes activos en un grupo.
 * @param {string} groupId
 * @returns {Promise<number>}
 */
export async function getStudentCount(groupId) {
  return await db.estudiantes
    .where('grupoId')
    .equals(groupId)
    .and(s => s.activo === true)
    .count();
}
