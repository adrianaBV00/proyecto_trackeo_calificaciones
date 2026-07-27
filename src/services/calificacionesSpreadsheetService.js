import { db } from '../data/db.js';
import { SYNC_STATUS } from '../data/constants.js';

/**
 * Servicio de datos para la vista spreadsheet de calificaciones.
 * Provee queries con filtros avanzados, ordenamiento, umbrales de color
 * y operaciones de guardado individual.
 */

// ─── Funciones puras ────────────────────────────────────────────────────────────

/**
 * Determina el color de una calificación según los umbrales configurados.
 * @param {number|null|undefined} value - Valor de la calificación
 * @param {{ verde: number, amarillo: number }} umbrales - Umbrales de color
 * @returns {'verde'|'amarillo'|'rojo'|'neutro'}
 */
export function getColorForValue(value, umbrales) {
  if (value === null || value === undefined) {
    return 'neutro';
  }
  if (value >= umbrales.verde) {
    return 'verde';
  }
  if (value >= umbrales.amarillo) {
    return 'amarillo';
  }
  return 'rojo';
}

/**
 * Valida que un valor de calificación esté en el rango [0, 10] con incrementos de 0.1.
 * @param {*} value - Valor a validar
 * @returns {boolean}
 */
export function isValidGradeValue(value) {
  if (typeof value !== 'number' || isNaN(value)) {
    return false;
  }
  if (value < 0 || value > 10) {
    return false;
  }
  // Verificar que sea múltiplo de 0.1 (con tolerancia de punto flotante)
  const remainder = Math.abs(Math.round(value * 10) - value * 10);
  return remainder < 0.001;
}

/**
 * Ordena evaluaciones por fecha.
 * @param {Array} evaluations - Lista de evaluaciones con campo `fecha`
 * @param {'asc'|'desc'} direction - Dirección del ordenamiento
 * @returns {Array} Nueva lista ordenada
 */
export function sortEvaluationsByFecha(evaluations, direction) {
  return [...evaluations].sort((a, b) => {
    const dateA = a.fecha || '';
    const dateB = b.fecha || '';
    const comparison = dateA.localeCompare(dateB);
    return direction === 'asc' ? comparison : -comparison;
  });
}

/**
 * Ordena estudiantes por nombre completo.
 * @param {Array} students - Lista de estudiantes con campo `nombreCompleto`
 * @param {'asc'|'desc'} direction - Dirección del ordenamiento
 * @returns {Array} Nueva lista ordenada
 */
export function sortStudentsByNombre(students, direction) {
  return [...students].sort((a, b) => {
    const nameA = a.nombreCompleto || '';
    const nameB = b.nombreCompleto || '';
    const comparison = nameA.localeCompare(nameB, 'es', { sensitivity: 'base' });
    return direction === 'asc' ? comparison : -comparison;
  });
}

/**
 * Ordena evaluaciones por completitud (cantidad de calificaciones registradas vs total de estudiantes).
 * @param {Array} evaluations - Lista de evaluaciones
 * @param {Object} gradesCountMap - Mapa { evaluationId: número de calificaciones registradas }
 * @param {number} totalStudents - Número total de estudiantes activos
 * @param {'asc'|'desc'} direction - 'desc' = finalizadas primero, 'asc' = pendientes primero
 * @returns {Array} Nueva lista ordenada
 */
export function sortEvaluationsByCompleteness(evaluations, gradesCountMap, totalStudents, direction) {
  return [...evaluations].sort((a, b) => {
    const countA = gradesCountMap[a.id] || 0;
    const countB = gradesCountMap[b.id] || 0;
    const ratioA = totalStudents > 0 ? countA / totalStudents : 0;
    const ratioB = totalStudents > 0 ? countB / totalStudents : 0;
    const comparison = ratioA - ratioB;
    // 'desc' = finalizadas primero (mayor ratio primero)
    return direction === 'desc' ? -comparison : comparison;
  });
}

/**
 * Filtra evaluaciones por periodoId.
 * Si periodoId es vacío/null/undefined, retorna todas las evaluaciones sin filtrar.
 * @param {Array} evaluations - Lista de evaluaciones
 * @param {string|null} periodoId - ID del periodo a filtrar
 * @returns {Array} Evaluaciones filtradas
 */
export function filterEvaluationsByPeriodo(evaluations, periodoId) {
  if (!periodoId) {
    return evaluations;
  }
  return evaluations.filter(e => e.periodoId === periodoId);
}

/**
 * Ordena estudiantes por numLista (ascendente o descendente). Estudiantes sin numLista van al final.
 * @param {Array} students - Lista de estudiantes con campo `numLista`
 * @param {'asc'|'desc'} direction - Dirección de ordenamiento
 * @returns {Array} Lista ordenada (nueva referencia, no muta el original)
 */
export function sortStudentsByNumLista(students, direction) {
  return [...students].sort((a, b) => {
    const aNull = a.numLista === null || a.numLista === undefined;
    const bNull = b.numLista === null || b.numLista === undefined;

    // Nulls siempre al final independientemente de la dirección
    if (aNull && bNull) return 0;
    if (aNull) return 1;
    if (bNull) return -1;

    const comparison = a.numLista - b.numLista;
    return direction === 'asc' ? comparison : -comparison;
  });
}

/**
 * Determina el icono de accesibilidad según el color de la celda.
 * @param {'verde'|'amarillo'|'rojo'|'neutro'} color
 * @returns {{ icon: string|null, label: string }}
 *   - verde → { icon: '✓', label: 'dominio' }
 *   - amarillo → { icon: '—', label: 'en desarrollo' }
 *   - rojo → { icon: '▼', label: 'requiere apoyo' }
 *   - neutro → { icon: null, label: '' }
 */
export function getAccessibilityIndicator(color) {
  switch (color) {
    case 'verde':
      return { icon: '✓', label: 'dominio' };
    case 'amarillo':
      return { icon: '—', label: 'en desarrollo' };
    case 'rojo':
      return { icon: '▼', label: 'requiere apoyo' };
    default:
      return { icon: null, label: '' };
  }
}

// ─── Funciones asíncronas (acceso a Dexie) ──────────────────────────────────────

/**
 * Obtiene datos del spreadsheet con filtros aplicados.
 * @param {{ grupoId: string, asignaturaId?: string, areaId?: string, temaId?: string }} filters
 * @returns {Promise<{ students: Array, evaluations: Array, gradesMap: Object }>}
 */
export async function getFilteredSpreadsheetData(filters) {
  const { grupoId, asignaturaId, areaId, temaId } = filters;

  if (!grupoId) {
    return { students: [], evaluations: [], gradesMap: {} };
  }

  // 1. Obtener estudiantes activos del grupo
  const students = await db.estudiantes
    .where('grupoId')
    .equals(grupoId)
    .and(s => s.activo === true)
    .toArray();

  // 2. Obtener temas del grupo (con filtro opcional de asignatura)
  let temas;
  if (asignaturaId) {
    temas = await db.temas
      .where('grupoId')
      .equals(grupoId)
      .and(t => String(t.asignaturaId) === asignaturaId)
      .toArray();
  } else {
    temas = await db.temas
      .where('grupoId')
      .equals(grupoId)
      .toArray();
  }

  const temaIds = temas.map(t => t.id);

  // 3. Obtener evaluaciones
  let evaluations = [];
  if (temaId) {
    // Filtro directo por temaId
    evaluations = await db.evaluaciones
      .where('temaId')
      .equals(temaId)
      .toArray();
  } else if (temaIds.length > 0) {
    // Obtener evaluaciones de todos los temas filtrados
    evaluations = await db.evaluaciones
      .where('temaId')
      .anyOf(temaIds)
      .toArray();
  }

  // 4. Filtro por área — areaEvaluacionId vive en evaluaciones (db v10), no en temas
  if (areaId) {
    evaluations = evaluations.filter(
      e => e.areaEvaluacionId !== null &&
           e.areaEvaluacionId !== undefined &&
           String(e.areaEvaluacionId) === String(areaId)
    );
  }

  // 5. Obtener calificaciones para los estudiantes y evaluaciones
  const evaluationIds = evaluations.map(e => e.id);
  const studentIds = students.map(s => s.id);

  let grades = [];
  if (evaluationIds.length > 0 && studentIds.length > 0) {
    grades = await db.calificaciones
      .where('evaluacionId')
      .anyOf(evaluationIds)
      .and(c => studentIds.includes(c.estudianteId))
      .toArray();
  }

  // 6. Construir gradesMap con key `${estudianteId}_${evaluacionId}`
  const gradesMap = {};
  for (const grade of grades) {
    const key = `${grade.estudianteId}_${grade.evaluacionId}`;
    gradesMap[key] = grade;
  }

  return { students, evaluations, gradesMap };
}

/**
 * Obtiene los umbrales de color de la tabla configuracion.
 * @returns {Promise<{ verde: number, amarillo: number }>}
 */
export async function getUmbralesColor() {
  const verdeRecord = await db.configuracion.get('umbral_verde');
  const amarilloRecord = await db.configuracion.get('umbral_amarillo');

  const verde = verdeRecord ? Number(verdeRecord.valor) : 8;
  const amarillo = amarilloRecord ? Number(amarilloRecord.valor) : 6;

  return { verde, amarillo };
}

/**
 * Guarda o actualiza una calificación individual.
 * Si ya existe una calificación para el par estudianteId+evaluacionId, se actualiza.
 * Si no existe, se crea un nuevo registro.
 * @param {{ estudianteId: string, evaluacionId: string, temaId: string, valor: number }} data
 * @returns {Promise<{ id: string, isNew: boolean }>}
 */
export async function saveOrUpdateGrade(data) {
  const { estudianteId, evaluacionId, temaId, valor } = data;

  // Buscar calificación existente por composite key
  const existing = await db.calificaciones
    .where('[evaluacionId+estudianteId]')
    .equals([evaluacionId, estudianteId])
    .first();

  if (existing) {
    // Actualizar registro existente
    const now = new Date().toISOString();
    await db.calificaciones.update(existing.id, {
      valor,
      fechaRegistro: now,
      syncStatus: SYNC_STATUS.PENDING
    });
    return { id: existing.id, isNew: false };
  } else {
    // Crear nuevo registro
    const now = new Date().toISOString();
    const newGrade = {
      id: crypto.randomUUID(),
      estudianteId,
      evaluacionId,
      temaId,
      valor,
      fechaRegistro: now,
      syncStatus: SYNC_STATUS.PENDING
    };
    await db.calificaciones.add(newGrade);
    return { id: newGrade.id, isNew: true };
  }
}

/**
 * Determina si una evaluación tiene todas las calificaciones registradas.
 * @param {string} evaluationId - ID de la evaluación
 * @param {number} totalStudents - Número de estudiantes activos del grupo
 * @returns {Promise<boolean>}
 */
export async function isEvaluationComplete(evaluationId, totalStudents) {
  if (totalStudents <= 0) {
    return true;
  }

  const count = await db.calificaciones
    .where('evaluacionId')
    .equals(evaluationId)
    .count();

  return count >= totalStudents;
}
