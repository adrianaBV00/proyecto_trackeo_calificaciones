import { db } from '../data/db.js';
import { getUmbralesColor } from './calificacionesSpreadsheetService.js';

/**
 * Clasifica un promedio según los umbrales configurados.
 * @param {number|null|undefined} promedio - Valor entre 0 y 10
 * @param {{ verde: number, amarillo: number }} umbrales
 * @returns {'verde'|'amarillo'|'rojo'|'neutro'}
 */
export function clasificarSemaforo(promedio, umbrales) {
  if (promedio === null || promedio === undefined) return 'neutro';
  if (promedio >= umbrales.verde) return 'verde';
  if (promedio >= umbrales.amarillo) return 'amarillo';
  return 'rojo';
}

/**
 * Extrae el apellido (última palabra) de un nombre completo para ordenamiento.
 * @param {string} nombreCompleto
 * @returns {string}
 */
function getApellido(nombreCompleto) {
  const partes = (nombreCompleto || '').trim().split(/\s+/);
  return partes.length > 0 ? partes[partes.length - 1].toLowerCase() : '';
}

/**
 * Genera la matriz de datos del mapa de calor.
 * @param {string} grupoId
 * @param {number} bimestre - ID del periodo
 * @param {string} asignaturaId - ID de la asignatura
 * @returns {Promise<{ alumnos: Array, conceptos: Array, matriz: Array<Array<{valor: number|null, color: string}>> }>}
 */
export async function getHeatmapData(grupoId, bimestre, asignaturaId) {
  // 1. Obtener alumnos activos del grupo, ordenados alfabéticamente por apellido
  const estudiantes = await db.estudiantes
    .where('grupoId')
    .equals(grupoId)
    .toArray();

  const alumnosActivos = estudiantes
    .filter(e => e.activo !== false)
    .sort((a, b) => {
      const apellidoA = getApellido(a.nombreCompleto);
      const apellidoB = getApellido(b.nombreCompleto);
      return apellidoA.localeCompare(apellidoB, 'es');
    });

  // 2. Obtener todos los temas de esta asignatura en el grupo
  const temas = await db.temas
    .where('grupoId')
    .equals(grupoId)
    .toArray();

  const temasDeAsignatura = temas.filter(t => String(t.asignaturaId) === String(asignaturaId));
  const temaIds = temasDeAsignatura.map(t => t.id);

  // 3. Obtener evaluaciones de TODOS los temas de esta asignatura para el periodo
  let evaluacionesAsignatura = [];
  if (temaIds.length > 0) {
    const todasEvaluaciones = await db.evaluaciones
      .where('temaId')
      .anyOf(temaIds)
      .toArray();

    // Filtrar por periodo
    evaluacionesAsignatura = todasEvaluaciones.filter(
      e => e.periodoId === bimestre || e.periodoId === String(bimestre)
    );
  }

  // 4. Obtener calificaciones para las evaluaciones del periodo
  const evaluacionIds = evaluacionesAsignatura.map(e => e.id);

  let calificaciones = [];
  if (evaluacionIds.length > 0) {
    calificaciones = await db.calificaciones
      .where('evaluacionId')
      .anyOf(evaluacionIds)
      .toArray();
  }

  // 5. Obtener umbrales configurados
  const umbrales = await getUmbralesColor();

  // 6. Construir mapa de calificaciones: { estudianteId -> { evaluacionId -> [valores] } }
  const calificacionesMap = {};
  for (const cal of calificaciones) {
    if (!calificacionesMap[cal.estudianteId]) {
      calificacionesMap[cal.estudianteId] = {};
    }
    if (!calificacionesMap[cal.estudianteId][cal.evaluacionId]) {
      calificacionesMap[cal.estudianteId][cal.evaluacionId] = [];
    }
    if (cal.valor !== null && cal.valor !== undefined) {
      calificacionesMap[cal.estudianteId][cal.evaluacionId].push(Number(cal.valor));
    }
  }

  // 7. Construir la matriz — conceptos son las evaluaciones con su concepto/nombre
  const alumnos = alumnosActivos.map(e => ({
    id: e.id,
    nombre: e.nombreCompleto
  }));

  const conceptos = evaluacionesAsignatura.map(e => ({
    id: e.id,
    nombre: e.concepto || e.nombre
  }));

  const matriz = alumnosActivos.map(alumno => {
    return evaluacionesAsignatura.map(evaluacion => {
      const valores = calificacionesMap[alumno.id]?.[evaluacion.id] || [];

      if (valores.length === 0) {
        return { valor: null, color: 'neutro' };
      }

      const promedio = valores.reduce((sum, v) => sum + v, 0) / valores.length;
      const color = clasificarSemaforo(promedio, umbrales);

      return { valor: Math.round(promedio * 10) / 10, color };
    });
  });

  return { alumnos, conceptos, matriz };
}

/**
 * Obtiene observaciones y plan de acción de un alumno.
 * @param {string} estudianteId
 * @param {number} bimestre
 * @returns {Promise<{ observaciones: string, planAccion: string }>}
 */
export async function getObservaciones(estudianteId, bimestre) {
  const registro = await db.observacionesMapaCalor
    .where('[estudianteId+bimestre]')
    .equals([estudianteId, bimestre])
    .first();

  if (!registro) {
    return { observaciones: '', planAccion: '' };
  }

  return {
    observaciones: registro.observaciones || '',
    planAccion: registro.planAccion || ''
  };
}

/**
 * Guarda observaciones/plan de acción del alumno.
 * @param {string} estudianteId
 * @param {number} bimestre
 * @param {{ observaciones?: string, planAccion?: string }} data
 * @returns {Promise<void>}
 */
export async function saveObservaciones(estudianteId, bimestre, data) {
  const existing = await db.observacionesMapaCalor
    .where('[estudianteId+bimestre]')
    .equals([estudianteId, bimestre])
    .first();

  if (existing) {
    // Actualizar registro existente
    await db.observacionesMapaCalor.update(existing.id, {
      ...data,
      updatedAt: new Date().toISOString()
    });
  } else {
    // Crear nuevo registro
    await db.observacionesMapaCalor.add({
      estudianteId,
      bimestre,
      observaciones: data.observaciones || '',
      planAccion: data.planAccion || '',
      updatedAt: new Date().toISOString()
    });
  }
}
