import { db } from '../data/db.js';

/**
 * Servicio para gestión de asignaturas y agrupaciones de asignaturas.
 */

// ─── Validación interna ───

/**
 * Valida el nombre de una asignatura o agrupación (2-80 caracteres).
 * @param {string} nombre
 * @returns {{ valid: boolean, error?: string }}
 */
function validateNombreAsignatura(nombre) {
  if (!nombre || typeof nombre !== 'string' || nombre.trim().length < 2) {
    return { valid: false, error: 'El nombre debe tener entre 2 y 80 caracteres' };
  }
  if (nombre.trim().length > 80) {
    return { valid: false, error: 'El nombre debe tener entre 2 y 80 caracteres' };
  }
  return { valid: true };
}

// ─── CRUD Asignaturas ───

/**
 * Obtiene todas las asignaturas.
 * @returns {Promise<Array<{ id: number, nombre: string }>>}
 */
export async function getAsignaturas() {
  return await db.asignaturas.toArray();
}

/**
 * Crea una nueva asignatura.
 * @param {string} nombre - Nombre (2-80 caracteres)
 * @returns {Promise<string>} ID creado
 * @throws {Error} Si nombre duplicado o inválido
 */
export async function createAsignatura(nombre) {
  const validation = validateNombreAsignatura(nombre);
  if (!validation.valid) {
    throw new Error(validation.error);
  }

  const nombreTrimmed = nombre.trim();

  // Verificar unicidad case-insensitive
  const existentes = await db.asignaturas.toArray();
  const duplicada = existentes.find(
    a => a.nombre.trim().toLowerCase() === nombreTrimmed.toLowerCase()
  );

  if (duplicada) {
    throw new Error('Ya existe una asignatura con ese nombre');
  }

  const id = await db.asignaturas.add({ nombre: nombreTrimmed });
  return String(id);
}

/**
 * Actualiza el nombre de una asignatura.
 * @param {string|number} id
 * @param {string} nombre
 * @returns {Promise<void>}
 * @throws {Error} Si nombre duplicado, inválido o asignatura no existe
 */
export async function updateAsignatura(id, nombre) {
  const validation = validateNombreAsignatura(nombre);
  if (!validation.valid) {
    throw new Error(validation.error);
  }

  const numericId = Number(id);
  const asignatura = await db.asignaturas.get(numericId);
  if (!asignatura) {
    throw new Error('La asignatura no existe');
  }

  const nombreTrimmed = nombre.trim();

  // Verificar unicidad case-insensitive (excluyendo la actual)
  const existentes = await db.asignaturas.toArray();
  const duplicada = existentes.find(
    a => a.id !== numericId && a.nombre.trim().toLowerCase() === nombreTrimmed.toLowerCase()
  );

  if (duplicada) {
    throw new Error('Ya existe una asignatura con ese nombre');
  }

  await db.asignaturas.update(numericId, { nombre: nombreTrimmed });
}

/**
 * Elimina una asignatura (solo si no tiene temas ni ponderaciones asociadas).
 * @param {string|number} id
 * @returns {Promise<void>}
 * @throws {Error} Si tiene dependencias o no existe
 */
export async function deleteAsignatura(id) {
  const numericId = Number(id);
  const asignatura = await db.asignaturas.get(numericId);
  if (!asignatura) {
    throw new Error('La asignatura no existe');
  }

  // Verificar temas asociados
  const temasAsociados = await db.temas
    .where('asignaturaId')
    .equals(numericId)
    .count();

  if (temasAsociados > 0) {
    throw new Error('No se puede eliminar una asignatura que tiene temas o ponderaciones asociadas');
  }

  // Verificar ponderaciones asociadas (materiaId referencia asignaturas.id)
  const ponderacionesAsociadas = await db.ponderaciones
    .where('materiaId')
    .equals(String(numericId))
    .count();

  if (ponderacionesAsociadas > 0) {
    throw new Error('No se puede eliminar una asignatura que tiene temas o ponderaciones asociadas');
  }

  await db.asignaturas.delete(numericId);
}

// ─── CRUD Agrupaciones ───

/**
 * Obtiene todas las agrupaciones de asignaturas.
 * @returns {Promise<Array<{ id: number, nombre: string, asignaturasIds: string[] }>>}
 */
export async function getAgrupaciones() {
  return await db.agrupacionAsignaturas.toArray();
}

/**
 * Crea una nueva agrupación de asignaturas.
 * @param {{ nombre: string, asignaturasIds: string[] }} data
 * @returns {Promise<string>} ID creado
 * @throws {Error} Si nombre duplicado, miembros inválidos o asignatura ya pertenece a otra agrupación
 */
export async function createAgrupacion(data) {
  const { nombre, asignaturasIds } = data;

  // Validar nombre
  const validation = validateNombreAsignatura(nombre);
  if (!validation.valid) {
    throw new Error(validation.error);
  }

  const nombreTrimmed = nombre.trim();

  // Verificar unicidad de nombre case-insensitive
  const existentes = await db.agrupacionAsignaturas.toArray();
  const duplicada = existentes.find(
    a => a.nombre.trim().toLowerCase() === nombreTrimmed.toLowerCase()
  );

  if (duplicada) {
    throw new Error('Ya existe una agrupación con ese nombre');
  }

  // Validar cantidad de miembros (2-10)
  if (!Array.isArray(asignaturasIds) || asignaturasIds.length < 2 || asignaturasIds.length > 10) {
    throw new Error('La agrupación debe tener entre 2 y 10 asignaturas');
  }

  // Validar exclusividad: ninguna asignatura puede pertenecer a otra agrupación
  for (const asigId of asignaturasIds) {
    const agrupacionExistente = existentes.find(
      ag => ag.asignaturasIds && ag.asignaturasIds.includes(String(asigId))
    );
    if (agrupacionExistente) {
      throw new Error(`La asignatura ya pertenece a la agrupación "${agrupacionExistente.nombre}"`);
    }
  }

  const id = await db.agrupacionAsignaturas.add({
    nombre: nombreTrimmed,
    asignaturasIds: asignaturasIds.map(String)
  });

  return String(id);
}

/**
 * Actualiza una agrupación existente.
 * @param {string|number} id
 * @param {{ nombre?: string, asignaturasIds?: string[] }} data
 * @returns {Promise<void>}
 * @throws {Error} Si nombre duplicado, miembros inválidos o exclusividad violada
 */
export async function updateAgrupacion(id, data) {
  const numericId = Number(id);
  const agrupacion = await db.agrupacionAsignaturas.get(numericId);
  if (!agrupacion) {
    throw new Error('La agrupación no existe');
  }

  const updates = {};

  // Validar nombre si se proporciona
  if (data.nombre !== undefined) {
    const validation = validateNombreAsignatura(data.nombre);
    if (!validation.valid) {
      throw new Error(validation.error);
    }

    const nombreTrimmed = data.nombre.trim();

    // Verificar unicidad case-insensitive (excluyendo la actual)
    const existentes = await db.agrupacionAsignaturas.toArray();
    const duplicada = existentes.find(
      a => a.id !== numericId && a.nombre.trim().toLowerCase() === nombreTrimmed.toLowerCase()
    );

    if (duplicada) {
      throw new Error('Ya existe una agrupación con ese nombre');
    }

    updates.nombre = nombreTrimmed;
  }

  // Validar asignaturasIds si se proporcionan
  if (data.asignaturasIds !== undefined) {
    const { asignaturasIds } = data;

    if (!Array.isArray(asignaturasIds) || asignaturasIds.length < 2 || asignaturasIds.length > 10) {
      throw new Error('La agrupación debe tener entre 2 y 10 asignaturas');
    }

    // Validar exclusividad (excluyendo la agrupación actual)
    const todasAgrupaciones = await db.agrupacionAsignaturas.toArray();
    for (const asigId of asignaturasIds) {
      const agrupacionExistente = todasAgrupaciones.find(
        ag => ag.id !== numericId && ag.asignaturasIds && ag.asignaturasIds.includes(String(asigId))
      );
      if (agrupacionExistente) {
        throw new Error(`La asignatura ya pertenece a la agrupación "${agrupacionExistente.nombre}"`);
      }
    }

    updates.asignaturasIds = asignaturasIds.map(String);
  }

  await db.agrupacionAsignaturas.update(numericId, updates);
}

/**
 * Elimina una agrupación.
 * @param {string|number} id
 * @returns {Promise<void>}
 * @throws {Error} Si no existe
 */
export async function deleteAgrupacion(id) {
  const numericId = Number(id);
  const agrupacion = await db.agrupacionAsignaturas.get(numericId);
  if (!agrupacion) {
    throw new Error('La agrupación no existe');
  }

  await db.agrupacionAsignaturas.delete(numericId);
}

// ─── Cálculo de promedio de agrupación ───

/**
 * Calcula la calificación promedio de una agrupación para un estudiante y periodo.
 * Excluye asignaturas sin calificación. Retorna null si todas carecen de calificación.
 * @param {string|number} agrupacionId
 * @param {string|number} estudianteId
 * @param {string|number} periodoId
 * @returns {Promise<number|null>}
 */
export async function calcularPromedioAgrupacion(agrupacionId, estudianteId, periodoId) {
  const agrupacion = await db.agrupacionAsignaturas.get(Number(agrupacionId));
  if (!agrupacion) {
    throw new Error('La agrupación no existe');
  }

  const { asignaturasIds } = agrupacion;
  const calificacionesPorAsignatura = [];

  for (const asignaturaId of asignaturasIds) {
    // Buscar temas de esta asignatura
    const temas = await db.temas
      .where('asignaturaId')
      .equals(Number(asignaturaId))
      .toArray();

    if (temas.length === 0) continue;

    const temaIds = temas.map(t => t.id);

    // Buscar evaluaciones de esos temas en el periodo especificado
    const evaluaciones = await db.evaluaciones
      .where('periodoId')
      .equals(String(periodoId))
      .toArray();

    const evaluacionesDeAsignatura = evaluaciones.filter(
      e => temaIds.includes(e.temaId)
    );

    if (evaluacionesDeAsignatura.length === 0) continue;

    // Buscar calificaciones del estudiante en esas evaluaciones
    const evaluacionIds = evaluacionesDeAsignatura.map(e => e.id);
    let sumaCalificaciones = 0;
    let countCalificaciones = 0;

    for (const evalId of evaluacionIds) {
      const calificacion = await db.calificaciones
        .where('[evaluacionId+estudianteId]')
        .equals([evalId, String(estudianteId)])
        .first();

      if (calificacion && calificacion.valor !== null && calificacion.valor !== undefined) {
        sumaCalificaciones += Number(calificacion.valor);
        countCalificaciones++;
      }
    }

    if (countCalificaciones > 0) {
      calificacionesPorAsignatura.push(sumaCalificaciones / countCalificaciones);
    }
  }

  // Si ninguna asignatura tiene calificación, retornar null
  if (calificacionesPorAsignatura.length === 0) {
    return null;
  }

  // Promedio aritmético de las calificaciones de las asignaturas miembro
  const promedio = calificacionesPorAsignatura.reduce((acc, val) => acc + val, 0) / calificacionesPorAsignatura.length;
  return promedio;
}
