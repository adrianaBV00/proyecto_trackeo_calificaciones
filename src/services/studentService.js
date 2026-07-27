import { db } from '../data/db.js';
import { LIMITS, SYNC_STATUS } from '../data/constants.js';

/**
 * Servicio CRUD para gestión de estudiantes.
 */

/**
 * Crea un nuevo estudiante en un grupo.
 * @param {{ grupoId: string, nombreCompleto: string, numeroDeLista: number }} data
 * @returns {Promise<string>} ID del estudiante creado
 */
export async function createStudent({ grupoId, nombreCompleto, numeroDeLista }) {
  if (!grupoId) {
    throw new Error('El grupo es requerido');
  }
  if (!nombreCompleto || nombreCompleto.trim().length === 0) {
    throw new Error('El nombre completo del estudiante es requerido');
  }
  if (nombreCompleto.trim().length > LIMITS.MAX_STUDENT_NAME_LENGTH) {
    throw new Error(`El nombre no puede exceder ${LIMITS.MAX_STUDENT_NAME_LENGTH} caracteres`);
  }
  if (numeroDeLista === undefined || numeroDeLista === null) {
    throw new Error('El número de lista es requerido');
  }
  if (!Number.isInteger(numeroDeLista) || numeroDeLista < LIMITS.MIN_LIST_NUMBER || numeroDeLista > LIMITS.MAX_LIST_NUMBER) {
    throw new Error(`El número de lista debe ser un entero entre ${LIMITS.MIN_LIST_NUMBER} y ${LIMITS.MAX_LIST_NUMBER}`);
  }

  // Verificar unicidad del número de lista en el grupo (solo entre activos)
  const existing = await db.estudiantes
    .where('[grupoId+numeroDeLista]')
    .equals([grupoId, numeroDeLista])
    .and(s => s.activo === true)
    .first();

  if (existing) {
    throw new Error(`El número de lista ${numeroDeLista} ya está asignado a otro estudiante en este grupo`);
  }

  const now = new Date().toISOString();
  const student = {
    id: crypto.randomUUID(),
    grupoId,
    nombreCompleto: nombreCompleto.trim(),
    numeroDeLista,
    activo: true,
    createdAt: now,
    updatedAt: now,
    syncStatus: SYNC_STATUS.PENDING
  };

  await db.estudiantes.add(student);
  return student.id;
}

/**
 * Actualiza un estudiante existente.
 * @param {string} id
 * @param {{ nombreCompleto?: string, numeroDeLista?: number }} data
 */
export async function updateStudent(id, { nombreCompleto, numeroDeLista }) {
  const existing = await db.estudiantes.get(id);
  if (!existing) {
    throw new Error('Estudiante no encontrado');
  }

  const updates = { updatedAt: new Date().toISOString(), syncStatus: SYNC_STATUS.PENDING };

  if (nombreCompleto !== undefined) {
    if (!nombreCompleto || nombreCompleto.trim().length === 0) {
      throw new Error('El nombre completo del estudiante es requerido');
    }
    if (nombreCompleto.trim().length > LIMITS.MAX_STUDENT_NAME_LENGTH) {
      throw new Error(`El nombre no puede exceder ${LIMITS.MAX_STUDENT_NAME_LENGTH} caracteres`);
    }
    updates.nombreCompleto = nombreCompleto.trim();
  }

  if (numeroDeLista !== undefined) {
    if (!Number.isInteger(numeroDeLista) || numeroDeLista < LIMITS.MIN_LIST_NUMBER || numeroDeLista > LIMITS.MAX_LIST_NUMBER) {
      throw new Error(`El número de lista debe ser un entero entre ${LIMITS.MIN_LIST_NUMBER} y ${LIMITS.MAX_LIST_NUMBER}`);
    }

    // Verificar unicidad en el grupo (excluyendo el estudiante actual)
    const duplicate = await db.estudiantes
      .where('[grupoId+numeroDeLista]')
      .equals([existing.grupoId, numeroDeLista])
      .and(s => s.activo === true && s.id !== id)
      .first();

    if (duplicate) {
      throw new Error(`El número de lista ${numeroDeLista} ya está asignado a otro estudiante en este grupo`);
    }
    updates.numeroDeLista = numeroDeLista;
  }

  await db.estudiantes.update(id, updates);
}

/**
 * Soft-delete: desactiva un estudiante, preservando sus calificaciones.
 * @param {string} id
 */
export async function deleteStudent(id) {
  const existing = await db.estudiantes.get(id);
  if (!existing) {
    throw new Error('Estudiante no encontrado');
  }

  await db.estudiantes.update(id, {
    activo: false,
    updatedAt: new Date().toISOString(),
    syncStatus: SYNC_STATUS.PENDING
  });
}

/**
 * Obtiene los estudiantes activos de un grupo, ordenados por número de lista.
 * @param {string} groupId
 * @returns {Promise<Array>}
 */
export async function getStudentsByGroup(groupId) {
  const students = await db.estudiantes
    .where('grupoId')
    .equals(groupId)
    .and(s => s.activo === true)
    .toArray();

  return students.sort((a, b) => a.numeroDeLista - b.numeroDeLista);
}

/**
 * Obtiene un estudiante por ID.
 * @param {string} id
 * @returns {Promise<Object>}
 */
export async function getStudentById(id) {
  const student = await db.estudiantes.get(id);
  if (!student) {
    throw new Error('Estudiante no encontrado');
  }
  return student;
}

/**
 * Obtiene todos los estudiantes de un grupo (incluyendo inactivos).
 * @param {string} groupId
 * @returns {Promise<Array>}
 */
export async function getAllStudentsByGroup(groupId) {
  const students = await db.estudiantes
    .where('grupoId')
    .equals(groupId)
    .toArray();

  return students.sort((a, b) => a.numeroDeLista - b.numeroDeLista);
}
