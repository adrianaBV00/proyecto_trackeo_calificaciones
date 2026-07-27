import { db } from '../data/db.js';
import { LIMITS, SYNC_STATUS, DOMAIN_LEVELS, DOMAIN_THRESHOLDS } from '../data/constants.js';
import { getEvaluationsByTopic } from './evaluationService.js';

/**
 * Servicio CRUD para gestión de calificaciones.
 */

/**
 * Verifica si ya existe una calificación duplicada (mismo estudiante + evaluación + tema).
 * @param {string} estudianteId
 * @param {string} evaluacionId
 * @param {string} temaId
 * @returns {Promise<Object|null>} La calificación existente o null
 */
export async function checkDuplicateGrade(estudianteId, evaluacionId, temaId) {
  const existing = await db.calificaciones
    .where('[evaluacionId+estudianteId]')
    .equals([evaluacionId, estudianteId])
    .and(c => c.temaId === temaId)
    .first();

  return existing || null;
}

/**
 * Agrega una nueva calificación.
 * @param {{ estudianteId: string, evaluacionId: string, temaId: string, valor: number }} data
 * @returns {Promise<string>} ID de la calificación creada
 */
export async function addGrade({ estudianteId, evaluacionId, temaId, valor }) {
  if (!estudianteId) {
    throw new Error('El estudiante es requerido');
  }
  if (!evaluacionId) {
    throw new Error('La evaluación es requerida');
  }
  if (!temaId) {
    throw new Error('El tema es requerido');
  }
  if (valor === undefined || valor === null) {
    throw new Error('La calificación es requerida');
  }
  if (typeof valor !== 'number' || isNaN(valor) || valor < LIMITS.MIN_GRADE || valor > LIMITS.MAX_GRADE) {
    throw new Error(`La calificación debe ser un número entre ${LIMITS.MIN_GRADE} y ${LIMITS.MAX_GRADE}`);
  }

  // Verificar duplicado
  const duplicate = await checkDuplicateGrade(estudianteId, evaluacionId, temaId);
  if (duplicate) {
    throw new Error('Ya existe una calificación para este estudiante en esta evaluación y tema');
  }

  const now = new Date().toISOString();
  const grade = {
    id: crypto.randomUUID(),
    estudianteId,
    evaluacionId,
    temaId,
    valor,
    fechaRegistro: now,
    createdAt: now,
    updatedAt: now,
    syncStatus: SYNC_STATUS.PENDING
  };

  await db.calificaciones.add(grade);
  return grade.id;
}

/**
 * Actualiza una calificación existente.
 * @param {string} id
 * @param {{ valor: number }} data
 */
export async function updateGrade(id, { valor }) {
  const existing = await db.calificaciones.get(id);
  if (!existing) {
    throw new Error('Calificación no encontrada');
  }

  if (valor === undefined || valor === null) {
    throw new Error('La calificación es requerida');
  }
  if (typeof valor !== 'number' || isNaN(valor) || valor < LIMITS.MIN_GRADE || valor > LIMITS.MAX_GRADE) {
    throw new Error(`La calificación debe ser un número entre ${LIMITS.MIN_GRADE} y ${LIMITS.MAX_GRADE}`);
  }

  await db.calificaciones.update(id, {
    valor,
    updatedAt: new Date().toISOString(),
    syncStatus: SYNC_STATUS.PENDING
  });
}

/**
 * Obtiene todas las calificaciones de un estudiante en un tema.
 * @param {string} studentId
 * @param {string} topicId
 * @returns {Promise<Array>}
 */
export async function getGradesByStudentAndTopic(studentId, topicId) {
  return await db.calificaciones
    .where('[estudianteId+temaId]')
    .equals([studentId, topicId])
    .toArray();
}

/**
 * Obtiene todas las calificaciones de una evaluación.
 * @param {string} evaluationId
 * @returns {Promise<Array>}
 */
export async function getGradesByEvaluation(evaluationId) {
  return await db.calificaciones
    .where('evaluacionId')
    .equals(evaluationId)
    .toArray();
}

/**
 * Obtiene calificaciones en lote para un grupo, tema y evaluación específicos.
 * @param {string} groupId
 * @param {string} topicId
 * @param {string} evaluationId
 * @returns {Promise<Array>}
 */
export async function getBatchGrades(groupId, topicId, evaluationId) {
  // Obtener estudiantes activos del grupo
  const students = await db.estudiantes
    .where('grupoId')
    .equals(groupId)
    .and(s => s.activo === true)
    .toArray();

  const studentIds = students.map(s => s.id);

  // Obtener calificaciones de la evaluación
  const grades = await db.calificaciones
    .where('evaluacionId')
    .equals(evaluationId)
    .and(c => c.temaId === topicId && studentIds.includes(c.estudianteId))
    .toArray();

  return grades;
}

/**
 * Elimina una calificación por ID.
 * @param {string} id - ID de la calificación a eliminar
 * @returns {Promise<void>}
 */
export async function deleteGrade(id) {
  const existing = await db.calificaciones.get(id);
  if (!existing) {
    throw new Error('Calificación no encontrada');
  }
  await db.calificaciones.delete(id);
}

/**
 * Guarda múltiples calificaciones en lote (batch).
 * Actualiza existentes y crea nuevas según corresponda.
 * @param {Array<{estudianteId: string, evaluacionId: string, temaId: string, valor: number}>} grades
 * @returns {Promise<{saved: number, updated: number, errors: Array}>}
 */
export async function saveBatchGrades(grades) {
  const results = { saved: 0, updated: 0, errors: [] };

  await db.transaction('rw', db.calificaciones, async () => {
    for (const grade of grades) {
      try {
        if (grade.valor === null || grade.valor === undefined || grade.valor === '') continue;

        const numVal = Number(grade.valor);
        if (isNaN(numVal) || numVal < LIMITS.MIN_GRADE || numVal > LIMITS.MAX_GRADE) {
          results.errors.push({ estudianteId: grade.estudianteId, error: 'Valor fuera de rango' });
          continue;
        }

        const existing = await db.calificaciones
          .where('[evaluacionId+estudianteId]')
          .equals([grade.evaluacionId, grade.estudianteId])
          .and(c => c.temaId === grade.temaId)
          .first();

        const now = new Date().toISOString();

        if (existing) {
          await db.calificaciones.update(existing.id, {
            valor: numVal,
            updatedAt: now,
            syncStatus: SYNC_STATUS.PENDING,
          });
          results.updated++;
        } else {
          await db.calificaciones.add({
            id: crypto.randomUUID(),
            estudianteId: grade.estudianteId,
            evaluacionId: grade.evaluacionId,
            temaId: grade.temaId,
            valor: numVal,
            fechaRegistro: now,
            createdAt: now,
            updatedAt: now,
            syncStatus: SYNC_STATUS.PENDING,
          });
          results.saved++;
        }
      } catch (err) {
        results.errors.push({ estudianteId: grade.estudianteId, error: err.message });
      }
    }
  });

  return results;
}

/**
 * Obtiene todas las calificaciones de un grupo organizadas como tabla spreadsheet.
 * Retorna estudiantes como filas y evaluaciones como columnas.
 * @param {string} groupId
 * @param {string} [topicId] - Filtrar por tema (null = todos)
 * @param {string} [periodoId] - Filtrar por periodo/trimestre (null = todos)
 * @returns {Promise<{students: Array, evaluations: Array, grades: Object}>}
 */
export async function getGradesSpreadsheet(groupId, topicId = null, periodoId = null) {
  // Obtener estudiantes activos del grupo
  const students = await db.estudiantes
    .where('grupoId')
    .equals(groupId)
    .and(s => s.activo === true)
    .toArray();

  students.sort((a, b) => a.numeroDeLista - b.numeroDeLista);

  // Obtener temas del grupo
  let topics;
  if (topicId) {
    topics = [await db.temas.get(topicId)].filter(Boolean);
  } else {
    topics = await db.temas.where('grupoId').equals(groupId).toArray();
  }

  // Obtener evaluaciones de los temas (con filtro de periodo)
  const evaluations = [];
  for (const topic of topics) {
    let evals = await db.evaluaciones.where('temaId').equals(topic.id).toArray();
    if (periodoId) {
      evals = evals.filter(e => e.periodoId === periodoId);
    }
    evals.sort((a, b) => (a.fecha || '').localeCompare(b.fecha || ''));
    for (const ev of evals) {
      evaluations.push({ ...ev, topicNombre: topic.nombre });
    }
  }

  // Obtener todas las calificaciones relevantes en batch
  const studentIds = new Set(students.map(s => s.id));
  const evaluationIds = new Set(evaluations.map(e => e.id));

  const allGrades = await db.calificaciones.toArray();
  const relevantGrades = allGrades.filter(
    g => studentIds.has(g.estudianteId) && evaluationIds.has(g.evaluacionId)
  );

  // Organizar en mapa: { `${estudianteId}_${evaluacionId}`: calificacion }
  const gradesMap = {};
  for (const g of relevantGrades) {
    gradesMap[`${g.estudianteId}_${g.evaluacionId}`] = g;
  }

  return { students, evaluations, grades: gradesMap };
}

/**
 * Calcula el promedio simple (aritmético) de un conjunto de calificaciones.
 * @param {Array<{valor: number}>} grades - Calificaciones con campo valor
 * @returns {number|null} Promedio o null si no hay calificaciones
 */
export function calculateSimpleAverage(grades) {
  if (!grades || grades.length === 0) return null;
  const sum = grades.reduce((acc, g) => acc + g.valor, 0);
  return sum / grades.length;
}

/**
 * Calcula el promedio ponderado: sum(calificación × ponderación) / sum(ponderaciones).
 * Solo considera calificaciones que tienen evaluaciones con ponderación asignada.
 * @param {Array<{valor: number, evaluacionId: string}>} grades - Calificaciones
 * @param {Array<{id: string, ponderacion: number|null}>} evaluations - Evaluaciones con ponderación
 * @returns {number|null} Promedio ponderado o null si no hay datos válidos
 */
export function calculateWeightedAverage(grades, evaluations) {
  if (!grades || grades.length === 0 || !evaluations || evaluations.length === 0) return null;

  // Crear mapa de evaluación -> ponderación
  const weightMap = new Map();
  for (const ev of evaluations) {
    if (ev.ponderacion != null) {
      weightMap.set(ev.id, ev.ponderacion);
    }
  }

  let weightedSum = 0;
  let totalWeight = 0;

  for (const grade of grades) {
    const weight = weightMap.get(grade.evaluacionId);
    if (weight != null) {
      weightedSum += grade.valor * weight;
      totalWeight += weight;
    }
  }

  if (totalWeight === 0) return null;
  return weightedSum / totalWeight;
}

/**
 * Clasifica un promedio numérico en nivel de dominio.
 * @param {number} average - Promedio a clasificar
 * @returns {string} Nivel de dominio: 'destacado', 'en_desarrollo', 'requiere_apoyo'
 */
function classifyDomainLevel(average) {
  if (average >= DOMAIN_THRESHOLDS.DESTACADO) return DOMAIN_LEVELS.DESTACADO;
  if (average >= DOMAIN_THRESHOLDS.EN_DESARROLLO) return DOMAIN_LEVELS.EN_DESARROLLO;
  return DOMAIN_LEVELS.REQUIERE_APOYO;
}

/**
 * Calcula el nivel de dominio de un estudiante en un tema.
 * Usa promedio ponderado si todas las evaluaciones tienen ponderación,
 * caso contrario usa promedio simple.
 * @param {string} studentId - ID del estudiante
 * @param {string} topicId - ID del tema
 * @returns {Promise<{level: string|null, average: number|null}>}
 */
export async function calculateDomainLevel(studentId, topicId) {
  const grades = await getGradesByStudentAndTopic(studentId, topicId);
  if (!grades || grades.length === 0) {
    return { level: null, average: null };
  }

  const evaluations = await getEvaluationsByTopic(topicId);

  // Determinar si todas las evaluaciones tienen ponderación
  const allHaveWeights = evaluations.length > 0 && evaluations.every(e => e.ponderacion != null);

  let average;
  if (allHaveWeights) {
    // Validar suma de ponderaciones
    const totalWeight = evaluations.reduce((sum, e) => sum + e.ponderacion, 0);
    if (totalWeight > 100) {
      throw new Error(`La suma de ponderaciones (${totalWeight}%) excede el 100%. Corrija las ponderaciones antes de calcular el dominio.`);
    }
    if (totalWeight < 100) {
      console.warn(`La suma de ponderaciones (${totalWeight}%) es menor al 100%. El cálculo se realizará con las ponderaciones actuales.`);
    }
    average = calculateWeightedAverage(grades, evaluations);
  } else {
    average = calculateSimpleAverage(grades);
  }

  if (average === null) {
    return { level: null, average: null };
  }

  // Redondear a 1 decimal
  const roundedAverage = Math.round(average * 10) / 10;
  const level = classifyDomainLevel(roundedAverage);

  return { level, average: roundedAverage };
}

/**
 * Calcula el promedio de dominio de un grupo en un tema (o todos los temas si topicId es null).
 * @param {string} groupId - ID del grupo
 * @param {string|null} topicId - ID del tema (null para todos los temas)
 * @returns {Promise<number|null>} Promedio del grupo o null si no hay datos
 */
export async function getGroupAverage(groupId, topicId = null) {
  // Obtener estudiantes activos del grupo
  const students = await db.estudiantes
    .where('grupoId')
    .equals(groupId)
    .and(s => s.activo === true)
    .toArray();

  if (students.length === 0) return null;

  // Obtener temas relevantes
  let topics;
  if (topicId) {
    topics = [{ id: topicId }];
  } else {
    topics = await db.temas
      .where('grupoId')
      .equals(groupId)
      .toArray();
  }

  if (topics.length === 0) return null;

  let totalAverage = 0;
  let studentsWithGrades = 0;

  for (const student of students) {
    let studentSum = 0;
    let topicsWithGrades = 0;

    for (const topic of topics) {
      const result = await calculateDomainLevel(student.id, topic.id);
      if (result.average !== null) {
        studentSum += result.average;
        topicsWithGrades++;
      }
    }

    if (topicsWithGrades > 0) {
      totalAverage += studentSum / topicsWithGrades;
      studentsWithGrades++;
    }
  }

  if (studentsWithGrades === 0) return null;
  return Math.round((totalAverage / studentsWithGrades) * 10) / 10;
}

/**
 * Obtiene estudiantes cuyo promedio en un tema es ≤ 6 (requieren apoyo).
 * @param {string} groupId - ID del grupo
 * @param {string} topicId - ID del tema
 * @returns {Promise<Array<{student: Object, average: number}>>}
 */
export async function getStudentsRequiringSupport(groupId, topicId) {
  const students = await db.estudiantes
    .where('grupoId')
    .equals(groupId)
    .and(s => s.activo === true)
    .toArray();

  const results = [];

  for (const student of students) {
    const { average } = await calculateDomainLevel(student.id, topicId);
    if (average !== null && average <= DOMAIN_THRESHOLDS.EN_DESARROLLO) {
      results.push({ student, average });
    }
  }

  // Ordenar por promedio ascendente (los peores primero)
  results.sort((a, b) => a.average - b.average);

  return results;
}

/**
 * Detecta tendencias descendentes en una secuencia de calificaciones.
 * Tres calificaciones consecutivas estrictamente descendentes constituyen una tendencia.
 * @param {Array<{valor: number}>} grades - Calificaciones ordenadas cronológicamente por fecha de evaluación
 * @returns {Array<{startIndex: number, endIndex: number, grades: Array}>}
 */
export function detectDescendingTrend(grades) {
  const alerts = [];
  if (!grades || grades.length < 3) {
    return alerts;
  }

  for (let i = 2; i < grades.length; i++) {
    if (grades[i - 2].valor > grades[i - 1].valor && grades[i - 1].valor > grades[i].valor) {
      alerts.push({
        startIndex: i - 2,
        endIndex: i,
        grades: [grades[i - 2], grades[i - 1], grades[i]]
      });
    }
  }

  return alerts;
}

/**
 * Calcula la diferencia entre el promedio de un estudiante y el promedio del grupo en un tema.
 * @param {string} studentId
 * @param {string} groupId
 * @param {string} topicId
 * @returns {Promise<{studentAverage: number, groupAverage: number, difference: number}>}
 */
export async function calculateStudentVsGroupDifference(studentId, groupId, topicId) {
  // Calcular promedio del estudiante en el tema
  const studentGrades = await getGradesByStudentAndTopic(studentId, topicId);
  if (studentGrades.length === 0) {
    return { studentAverage: 0, groupAverage: 0, difference: 0 };
  }

  const studentAverage = studentGrades.reduce((sum, g) => sum + g.valor, 0) / studentGrades.length;

  // Calcular promedio del grupo en el tema
  const groupAvg = await getGroupAverage(groupId, topicId);
  const groupAverage = groupAvg !== null ? groupAvg : 0;

  const difference = Math.round((studentAverage - groupAverage) * 10) / 10;

  return {
    studentAverage: Math.round(studentAverage * 10) / 10,
    groupAverage: Math.round(groupAverage * 10) / 10,
    difference
  };
}

/**
 * Obtiene los temas con menor promedio del grupo.
 * @param {string} groupId
 * @param {number} [maxTopics=3] - Máximo número de temas a retornar
 * @returns {Promise<Array<{topic: Object, average: number}>>}
 */
export async function getLowestAverageTopics(groupId, maxTopics = LIMITS.MAX_OPPORTUNITY_TOPICS) {
  const topics = await db.temas
    .where('grupoId')
    .equals(groupId)
    .toArray();

  if (topics.length === 0) return [];

  const topicAverages = [];

  for (const topic of topics) {
    const average = await getGroupAverage(groupId, topic.id);
    // Solo incluir temas que tienen calificaciones
    if (average !== null && average > 0) {
      topicAverages.push({ topic, average });
    }
  }

  // Ordenar por promedio ascendente y retornar máximo maxTopics
  topicAverages.sort((a, b) => a.average - b.average);
  return topicAverages.slice(0, maxTopics);
}

/**
 * Obtiene la distribución de estudiantes por nivel de dominio en un tema.
 * @param {string} groupId
 * @param {string} topicId
 * @param {string|null} [periodoId=null] - Filtrar por periodo (null/vacío = todos)
 * @returns {Promise<{destacado: number, enDesarrollo: number, requiereApoyo: number, total: number}>}
 */
export async function getDashboardDistribution(groupId, topicId, periodoId = null) {
  const students = await db.estudiantes
    .where('grupoId')
    .equals(groupId)
    .and(s => s.activo === true)
    .toArray();

  // Obtener evaluaciones del tema, filtradas por periodo si se especifica
  let evaluations = await db.evaluaciones.where('temaId').equals(topicId).toArray();
  if (periodoId) {
    evaluations = evaluations.filter(e => e.periodoId === periodoId);
  }
  const evaluationIds = new Set(evaluations.map(e => e.id));

  let destacado = 0;
  let enDesarrollo = 0;
  let requiereApoyo = 0;
  let total = 0;

  for (const student of students) {
    let grades = await getGradesByStudentAndTopic(student.id, topicId);
    // Filtrar calificaciones que pertenecen a las evaluaciones del periodo
    if (periodoId) {
      grades = grades.filter(g => evaluationIds.has(g.evaluacionId));
    }
    if (grades.length === 0) continue;

    const average = grades.reduce((sum, g) => sum + g.valor, 0) / grades.length;
    total++;

    if (average >= DOMAIN_THRESHOLDS.DESTACADO) {
      destacado++;
    } else if (average >= DOMAIN_THRESHOLDS.EN_DESARROLLO) {
      enDesarrollo++;
    } else {
      requiereApoyo++;
    }
  }

  return { destacado, enDesarrollo, requiereApoyo, total };
}
