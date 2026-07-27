import { db } from '../data/db.js';
import { LIMITS, SYNC_STATUS } from '../data/constants.js';

/**
 * Servicio CRUD para gestión de estudiantes.
 */

/**
 * Crea un nuevo estudiante en un grupo.
 * Si no se pasa numeroDeLista, se asigna automáticamente según la posición
 * alfabética del nombre entre los estudiantes activos del grupo.
 * @param {{ grupoId: string, nombreCompleto: string, numeroDeLista?: number }} data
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

  const trimmedName = nombreCompleto.trim();

  // ── Auto-assign numeroDeLista if not provided ──────────────────────────────
  let finalNumero = numeroDeLista;

  if (finalNumero === undefined || finalNumero === null) {
    // Get all active students in the group, add the new name, sort alphabetically,
    // and assign position (1-based) as the list number.
    const activeStudents = await db.estudiantes
      .where('grupoId')
      .equals(grupoId)
      .and(s => s.activo === true)
      .toArray();

    const allNames = [...activeStudents.map(s => s.nombreCompleto), trimmedName];
    allNames.sort((a, b) => a.localeCompare(b, 'es', { sensitivity: 'base' }));
    finalNumero = allNames.indexOf(trimmedName) + 1;

    // Reassign all existing students' list numbers according to new alphabetical order
    const sortedExisting = activeStudents
      .map(s => ({ ...s }))
      .concat([{ nombreCompleto: trimmedName, _isNew: true }])
      .sort((a, b) => a.nombreCompleto.localeCompare(b.nombreCompleto, 'es', { sensitivity: 'base' }));

    for (let i = 0; i < sortedExisting.length; i++) {
      const entry = sortedExisting[i];
      if (entry._isNew) continue; // skip the new student (not yet in DB)
      const newNum = i + 1;
      if (entry.numeroDeLista !== newNum) {
        await db.estudiantes.update(entry.id, { numeroDeLista: newNum, updatedAt: new Date().toISOString() });
      }
    }
  } else {
    // Validate explicit numeroDeLista
    if (!Number.isInteger(finalNumero) || finalNumero < LIMITS.MIN_LIST_NUMBER || finalNumero > LIMITS.MAX_LIST_NUMBER) {
      throw new Error(`El número de lista debe ser un entero entre ${LIMITS.MIN_LIST_NUMBER} y ${LIMITS.MAX_LIST_NUMBER}`);
    }

    // Verificar unicidad del número de lista en el grupo (solo entre activos)
    const existing = await db.estudiantes
      .where('[grupoId+numeroDeLista]')
      .equals([grupoId, finalNumero])
      .and(s => s.activo === true)
      .first();

    if (existing) {
      throw new Error(`El número de lista ${finalNumero} ya está asignado a otro estudiante en este grupo`);
    }
  }

  const now = new Date().toISOString();
  const student = {
    id: crypto.randomUUID(),
    grupoId,
    nombreCompleto: trimmedName,
    numeroDeLista: finalNumero,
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
 * Si el nombre cambia, recalcula los números de lista de todo el grupo
 * para mantener el orden alfabético.
 * @param {string} id
 * @param {{ nombreCompleto?: string }} data
 */
export async function updateStudent(id, { nombreCompleto }) {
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

  await db.estudiantes.update(id, updates);

  // Recalculate list numbers for the entire group (alphabetical order)
  if (updates.nombreCompleto) {
    const activeStudents = await db.estudiantes
      .where('grupoId')
      .equals(existing.grupoId)
      .and(s => s.activo === true)
      .toArray();

    const sorted = activeStudents.sort((a, b) =>
      a.nombreCompleto.localeCompare(b.nombreCompleto, 'es', { sensitivity: 'base' })
    );

    for (let i = 0; i < sorted.length; i++) {
      const newNum = i + 1;
      if (sorted[i].numeroDeLista !== newNum) {
        await db.estudiantes.update(sorted[i].id, { numeroDeLista: newNum, updatedAt: new Date().toISOString() });
      }
    }
  }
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
