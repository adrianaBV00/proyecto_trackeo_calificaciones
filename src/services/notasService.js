import { db } from '../data/db.js';

/**
 * Servicio CRUD para notas rápidas por alumno.
 * Cada nota está vinculada a un estudiante, grupo, fecha y opcionalmente un tema.
 * Máximo 200 caracteres por nota.
 */

const MAX_CARACTERES_NOTA = 200;

/**
 * Crea una nota rápida para un alumno.
 * @param {{ estudianteId: string, grupoId: string, fecha: string, texto: string, temaId?: string }} data
 * @returns {Promise<number>} ID de la nota creada
 */
export async function crearNota({ estudianteId, grupoId, fecha, texto, temaId }) {
  if (!estudianteId) {
    throw new Error('El estudiante es requerido');
  }
  if (!grupoId) {
    throw new Error('El grupo es requerido');
  }
  if (!fecha) {
    throw new Error('La fecha es requerida');
  }
  if (!texto || texto.trim().length === 0) {
    throw new Error('El texto de la nota es requerido');
  }
  if (texto.length > MAX_CARACTERES_NOTA) {
    throw new Error(`La nota no puede exceder ${MAX_CARACTERES_NOTA} caracteres`);
  }

  const id = await db.notasAlumno.add({
    estudianteId,
    grupoId,
    fecha,
    texto: texto.trim(),
    temaId: temaId || null,
    creadoEn: new Date().toISOString()
  });

  return id;
}

/**
 * Actualiza el texto de una nota existente.
 * @param {number} id - ID de la nota
 * @param {string} texto - Nuevo texto (max 200 chars)
 * @returns {Promise<void>}
 */
export async function actualizarNota(id, texto) {
  if (!id) {
    throw new Error('El ID de la nota es requerido');
  }
  if (!texto || texto.trim().length === 0) {
    throw new Error('El texto de la nota es requerido');
  }
  if (texto.length > MAX_CARACTERES_NOTA) {
    throw new Error(`La nota no puede exceder ${MAX_CARACTERES_NOTA} caracteres`);
  }

  const existing = await db.notasAlumno.get(id);
  if (!existing) {
    throw new Error('Nota no encontrada');
  }

  await db.notasAlumno.update(id, {
    texto: texto.trim(),
    actualizadoEn: new Date().toISOString()
  });
}

/**
 * Elimina una nota por su ID.
 * @param {number} id - ID de la nota
 * @returns {Promise<void>}
 */
export async function eliminarNota(id) {
  if (!id) {
    throw new Error('El ID de la nota es requerido');
  }

  const existing = await db.notasAlumno.get(id);
  if (!existing) {
    throw new Error('Nota no encontrada');
  }

  await db.notasAlumno.delete(id);
}

/**
 * Obtiene todas las notas de un estudiante, ordenadas por fecha descendente (timeline).
 * @param {string} estudianteId
 * @returns {Promise<Array>}
 */
export async function obtenerNotasPorEstudiante(estudianteId) {
  if (!estudianteId) {
    throw new Error('El estudiante es requerido');
  }

  const notas = await db.notasAlumno
    .where('estudianteId')
    .equals(estudianteId)
    .toArray();

  return notas.sort((a, b) => b.fecha.localeCompare(a.fecha));
}

/**
 * Obtiene notas de un estudiante filtradas por rango de fechas.
 * @param {string} estudianteId
 * @param {string} fechaInicio - Fecha inicio (YYYY-MM-DD)
 * @param {string} fechaFin - Fecha fin (YYYY-MM-DD)
 * @returns {Promise<Array>}
 */
export async function obtenerNotasPorFecha(estudianteId, fechaInicio, fechaFin) {
  if (!estudianteId) {
    throw new Error('El estudiante es requerido');
  }
  if (!fechaInicio || !fechaFin) {
    throw new Error('El rango de fechas es requerido');
  }

  const notas = await db.notasAlumno
    .where('estudianteId')
    .equals(estudianteId)
    .toArray();

  return notas
    .filter(n => n.fecha >= fechaInicio && n.fecha <= fechaFin)
    .sort((a, b) => b.fecha.localeCompare(a.fecha));
}

/**
 * Obtiene notas de un estudiante filtradas por tema.
 * @param {string} estudianteId
 * @param {string} temaId
 * @returns {Promise<Array>}
 */
export async function obtenerNotasPorTema(estudianteId, temaId) {
  if (!estudianteId) {
    throw new Error('El estudiante es requerido');
  }
  if (!temaId) {
    throw new Error('El tema es requerido');
  }

  const notas = await db.notasAlumno
    .where('estudianteId')
    .equals(estudianteId)
    .toArray();

  return notas
    .filter(n => n.temaId === temaId)
    .sort((a, b) => b.fecha.localeCompare(a.fecha));
}

/**
 * Obtiene una nota por su ID.
 * @param {number} id
 * @returns {Promise<Object|undefined>}
 */
export async function obtenerNotaPorId(id) {
  if (!id) {
    throw new Error('El ID de la nota es requerido');
  }
  return await db.notasAlumno.get(id);
}

/**
 * Obtiene todas las notas de un grupo (para exportación de reportes).
 * @param {string} grupoId
 * @returns {Promise<Array>}
 */
export async function obtenerNotasPorGrupo(grupoId) {
  if (!grupoId) {
    throw new Error('El grupo es requerido');
  }

  const notas = await db.notasAlumno
    .where('grupoId')
    .equals(grupoId)
    .toArray();

  return notas.sort((a, b) => b.fecha.localeCompare(a.fecha));
}
