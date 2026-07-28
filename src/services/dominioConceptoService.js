import { db } from '../data/db.js';

/**
 * Servicio para calcular dominio de conceptos por alumno y asignatura.
 * Permite ver qué temas/conceptos domina un alumno y cuáles necesita reforzar.
 *
 * Los umbrales se leen de la tabla `configuracion` (configurables por el maestro).
 * Fallback: verde >= 8, amarillo >= 6
 */

// Cache de umbrales para evitar queries repetidas en la misma sesión
let _umbralesCache = null;

/**
 * Obtiene los umbrales configurados (usa cache en memoria).
 * @returns {Promise<{ verde: number, amarillo: number }>}
 */
async function getUmbralesConfigurables() {
  if (_umbralesCache) return _umbralesCache;
  try {
    const verdeConfig = await db.configuracion.get('umbral_verde');
    const amarilloConfig = await db.configuracion.get('umbral_amarillo');
    _umbralesCache = {
      verde: verdeConfig ? Number(verdeConfig.valor) : 8,
      amarillo: amarilloConfig ? Number(amarilloConfig.valor) : 6,
    };
  } catch {
    _umbralesCache = { verde: 8, amarillo: 6 };
  }
  return _umbralesCache;
}

/** Invalida el cache de umbrales (llamar si se actualizan en configuración) */
export function invalidarCacheUmbrales() {
  _umbralesCache = null;
}

/**
 * Clasifica un promedio en nivel de dominio de concepto.
 * Versión síncrona que usa umbrales por defecto o los proporcionados.
 * @param {number|null} promedio
 * @param {{ verde?: number, amarillo?: number }} [umbrales]
 * @returns {'domina'|'en_desarrollo'|'no_domina'|null}
 */
export function clasificarDominioConcepto(promedio, umbrales = { verde: 8, amarillo: 6 }) {
  if (promedio === null || promedio === undefined) return null;
  if (promedio >= umbrales.verde) return 'domina';
  if (promedio >= umbrales.amarillo) return 'en_desarrollo';
  return 'no_domina';
}

/**
 * Clasifica un promedio usando los umbrales configurados (async).
 * @param {number|null} promedio
 * @returns {Promise<'domina'|'en_desarrollo'|'no_domina'|null>}
 */
export async function clasificarDominioConceptoAsync(promedio) {
  const umbrales = await getUmbralesConfigurables();
  return clasificarDominioConcepto(promedio, umbrales);
}

/**
 * Obtiene el mapa de dominio de un alumno en una asignatura específica.
 * Retorna el promedio y nivel de dominio para cada tema de la asignatura.
 *
 * @param {string} estudianteId - ID del alumno
 * @param {string} grupoId - ID del grupo
 * @param {number|string} asignaturaId - ID de la asignatura
 * @param {string} [periodoId] - ID del periodo (opcional, filtra evaluaciones)
 * @returns {Promise<Array<{
 *   temaId: string,
 *   temaNombre: string,
 *   promedio: number|null,
 *   nivel: string|null,
 *   evaluaciones: number,
 *   tendencia: 'subiendo'|'bajando'|'estable'|null
 * }>>}
 */
export async function getDominioConceptosPorAsignatura(estudianteId, grupoId, asignaturaId, periodoId) {
  // Obtener temas de esta asignatura en el grupo
  const temas = await db.temas
    .where('grupoId')
    .equals(grupoId)
    .and(t => String(t.asignaturaId) === String(asignaturaId))
    .toArray();

  if (temas.length === 0) return [];

  const resultados = [];

  for (const tema of temas) {
    // Obtener evaluaciones del tema
    let evaluaciones = await db.evaluaciones
      .where('temaId')
      .equals(tema.id)
      .toArray();

    // Filtrar por periodo si se proporciona
    if (periodoId) {
      evaluaciones = evaluaciones.filter(ev => ev.periodoId === periodoId);
    }

    if (evaluaciones.length === 0) {
      resultados.push({
        temaId: tema.id,
        temaNombre: tema.nombre,
        promedio: null,
        nivel: null,
        evaluaciones: 0,
        tendencia: null,
      });
      continue;
    }

    // Obtener calificaciones del alumno en esas evaluaciones (ordenadas por fecha)
    const evalIds = evaluaciones.map(e => e.id);
    const calificaciones = [];

    for (const evalId of evalIds) {
      const calif = await db.calificaciones
        .where('[evaluacionId+estudianteId]')
        .equals([evalId, estudianteId])
        .first();
      if (calif) {
        const ev = evaluaciones.find(e => e.id === evalId);
        calificaciones.push({ ...calif, fecha: ev?.fecha || '' });
      }
    }

    if (calificaciones.length === 0) {
      resultados.push({
        temaId: tema.id,
        temaNombre: tema.nombre,
        promedio: null,
        nivel: null,
        evaluaciones: 0,
        tendencia: null,
      });
      continue;
    }

    // Calcular promedio
    const suma = calificaciones.reduce((acc, c) => acc + c.valor, 0);
    const promedio = Math.round((suma / calificaciones.length) * 10) / 10;
    const nivel = clasificarDominioConcepto(promedio);

    // Calcular tendencia (si hay 2+ calificaciones)
    let tendencia = null;
    if (calificaciones.length >= 2) {
      // Ordenar por fecha
      const ordenadas = [...calificaciones].sort((a, b) => (a.fecha || '').localeCompare(b.fecha || ''));
      const mitad = Math.floor(ordenadas.length / 2);
      const primerasMitad = ordenadas.slice(0, mitad);
      const segundaMitad = ordenadas.slice(mitad);

      const promPrimera = primerasMitad.reduce((s, c) => s + c.valor, 0) / primerasMitad.length;
      const promSegunda = segundaMitad.reduce((s, c) => s + c.valor, 0) / segundaMitad.length;

      const diff = promSegunda - promPrimera;
      if (diff > 0.5) tendencia = 'subiendo';
      else if (diff < -0.5) tendencia = 'bajando';
      else tendencia = 'estable';
    }

    resultados.push({
      temaId: tema.id,
      temaNombre: tema.nombre,
      promedio,
      nivel,
      evaluaciones: calificaciones.length,
      tendencia,
    });
  }

  return resultados;
}

/**
 * Obtiene la cobertura de áreas de evaluación para una asignatura en un periodo.
 * Verifica cuántas evaluaciones de cada área existen.
 *
 * @param {string} grupoId - ID del grupo
 * @param {number|string} asignaturaId - ID de la asignatura
 * @param {string} [periodoId] - ID del periodo (opcional)
 * @returns {Promise<Array<{
 *   areaId: string,
 *   areaNombre: string,
 *   cantidad: number,
 *   pesoConfigurado: number|null,
 *   completa: boolean
 * }>>}
 */
export async function getCoberturaAreas(grupoId, asignaturaId, periodoId) {
  // Obtener áreas de evaluación configuradas
  const areas = await db.areasEvaluacion.toArray();
  if (areas.length === 0) return [];

  // Obtener temas de esta asignatura en el grupo
  const temas = await db.temas
    .where('grupoId')
    .equals(grupoId)
    .and(t => String(t.asignaturaId) === String(asignaturaId))
    .toArray();

  const temaIds = temas.map(t => t.id);

  // Obtener evaluaciones de esos temas
  let evaluaciones = [];
  for (const temaId of temaIds) {
    const evals = await db.evaluaciones.where('temaId').equals(temaId).toArray();
    evaluaciones.push(...evals);
  }

  // Filtrar por periodo si se proporciona
  if (periodoId) {
    evaluaciones = evaluaciones.filter(ev => ev.periodoId === periodoId);
  }

  // Obtener ponderaciones configuradas para esta asignatura/periodo
  let ponderaciones = [];
  if (periodoId) {
    ponderaciones = await db.ponderaciones
      .where('[materiaId+bimestre]')
      .equals([String(asignaturaId), Number(periodoId)])
      .toArray();
  }

  const pesoMap = {};
  for (const p of ponderaciones) {
    pesoMap[String(p.areaId)] = p.peso;
  }

  // Contar evaluaciones por área
  const resultado = areas.map(area => {
    const cantidad = evaluaciones.filter(ev => String(ev.areaEvaluacionId) === String(area.id)).length;
    const pesoConfigurado = pesoMap[String(area.id)] ?? null;

    return {
      areaId: String(area.id),
      areaNombre: area.nombre,
      cantidad,
      pesoConfigurado,
      completa: cantidad > 0,
    };
  });

  return resultado;
}

/**
 * Calcula el promedio ponderado de un alumno en una asignatura usando las ponderaciones configuradas.
 * Si no hay ponderaciones configuradas, usa promedio aritmético simple.
 *
 * @param {string} estudianteId - ID del alumno
 * @param {string} grupoId - ID del grupo
 * @param {number|string} asignaturaId - ID de la asignatura
 * @param {number|string} periodoId - ID del periodo
 * @returns {Promise<{ promedioPonderado: number|null, desglose: Array<{ areaNombre: string, promedio: number|null, peso: number }>, usaPonderaciones: boolean }>}
 */
export async function calcularPromedioPonderado(estudianteId, grupoId, asignaturaId, periodoId) {
  // Obtener temas de la asignatura en el grupo
  const temas = await db.temas
    .where('grupoId')
    .equals(grupoId)
    .and(t => String(t.asignaturaId) === String(asignaturaId))
    .toArray();

  const temaIds = temas.map(t => t.id);

  // Obtener evaluaciones de esos temas en el periodo
  let evaluaciones = [];
  for (const temaId of temaIds) {
    const evals = await db.evaluaciones.where('temaId').equals(temaId).toArray();
    evaluaciones.push(...evals);
  }

  if (periodoId) {
    evaluaciones = evaluaciones.filter(ev => String(ev.periodoId) === String(periodoId));
  }

  if (evaluaciones.length === 0) {
    return { promedioPonderado: null, desglose: [], usaPonderaciones: false };
  }

  // Obtener ponderaciones configuradas
  const ponderaciones = periodoId
    ? await db.ponderaciones
        .where('[materiaId+bimestre]')
        .equals([String(asignaturaId), Number(periodoId)])
        .toArray()
    : [];

  const areas = await db.areasEvaluacion.toArray();
  const areaMap = {};
  for (const a of areas) {
    areaMap[String(a.id)] = a.nombre;
  }

  // Verificar si hay ponderaciones configuradas con suma = 100
  const sumaPesos = ponderaciones.reduce((s, p) => s + p.peso, 0);
  const usaPonderaciones = sumaPesos === 100 && ponderaciones.length > 0;

  // Obtener calificaciones del alumno en las evaluaciones
  const califsPorArea = {};

  for (const ev of evaluaciones) {
    const calif = await db.calificaciones
      .where('[evaluacionId+estudianteId]')
      .equals([ev.id, estudianteId])
      .first();

    if (calif) {
      const areaKey = ev.areaEvaluacionId ? String(ev.areaEvaluacionId) : 'sin_area';
      if (!califsPorArea[areaKey]) califsPorArea[areaKey] = [];
      califsPorArea[areaKey].push(calif.valor);
    }
  }

  if (Object.keys(califsPorArea).length === 0) {
    return { promedioPonderado: null, desglose: [], usaPonderaciones };
  }

  if (usaPonderaciones) {
    // Calcular promedio ponderado
    let sumaTotal = 0;
    let pesoAplicado = 0;
    const desglose = [];

    for (const pond of ponderaciones) {
      const areaKey = String(pond.areaId);
      const califs = califsPorArea[areaKey];

      if (califs && califs.length > 0) {
        const promedioArea = califs.reduce((s, v) => s + v, 0) / califs.length;
        sumaTotal += promedioArea * (pond.peso / 100);
        pesoAplicado += pond.peso;
        desglose.push({
          areaNombre: areaMap[areaKey] || 'Sin nombre',
          promedio: Math.round(promedioArea * 10) / 10,
          peso: pond.peso,
        });
      } else {
        desglose.push({
          areaNombre: areaMap[areaKey] || 'Sin nombre',
          promedio: null,
          peso: pond.peso,
        });
      }
    }

    // Si no se aplicó ningún peso, retornar null
    if (pesoAplicado === 0) {
      return { promedioPonderado: null, desglose, usaPonderaciones: true };
    }

    // Normalizar si no se cubrieron todas las áreas
    const promedioPonderado = pesoAplicado === 100
      ? Math.round(sumaTotal * 10) / 10
      : Math.round((sumaTotal / (pesoAplicado / 100)) * 10) / 10;

    return { promedioPonderado, desglose, usaPonderaciones: true };
  }

  // Sin ponderaciones: promedio aritmético simple
  const todasCalifs = Object.values(califsPorArea).flat();
  const promedio = Math.round((todasCalifs.reduce((s, v) => s + v, 0) / todasCalifs.length) * 10) / 10;

  return { promedioPonderado: promedio, desglose: [], usaPonderaciones: false };
}

/**
 * Genera un reporte de "qué no domina" un alumno para comunicar a padres.
 *
 * @param {string} estudianteId - ID del alumno
 * @param {string} grupoId - ID del grupo
 * @param {string} [periodoId] - ID del periodo
 * @returns {Promise<{
 *   nombreAlumno: string,
 *   asignaturas: Array<{
 *     nombre: string,
 *     promedio: number|null,
 *     nivel: string|null,
 *     temasDomina: string[],
 *     temasNoDomina: Array<{ nombre: string, promedio: number }>,
 *     temasEnDesarrollo: Array<{ nombre: string, promedio: number }>
 *   }>
 * }>}
 */
export async function getReporteDominio(estudianteId, grupoId, periodoId) {
  const estudiante = await db.estudiantes.get(estudianteId);
  if (!estudiante) throw new Error('Estudiante no encontrado');

  const asignaturas = await db.asignaturas.toArray();
  if (asignaturas.length === 0) return { nombreAlumno: estudiante.nombreCompleto, asignaturas: [] };

  const resultado = [];

  for (const asig of asignaturas) {
    const dominio = await getDominioConceptosPorAsignatura(
      estudianteId, grupoId, asig.id, periodoId
    );

    // Filtrar temas con datos
    const temasConDatos = dominio.filter(d => d.promedio !== null);
    if (temasConDatos.length === 0) continue;

    const temasDomina = temasConDatos.filter(d => d.nivel === 'domina').map(d => d.temaNombre);
    const temasNoDomina = temasConDatos
      .filter(d => d.nivel === 'no_domina')
      .map(d => ({ nombre: d.temaNombre, promedio: d.promedio }));
    const temasEnDesarrollo = temasConDatos
      .filter(d => d.nivel === 'en_desarrollo')
      .map(d => ({ nombre: d.temaNombre, promedio: d.promedio }));

    // Calcular promedio general de la asignatura
    const promedioAsig = Math.round(
      (temasConDatos.reduce((s, d) => s + d.promedio, 0) / temasConDatos.length) * 10
    ) / 10;

    resultado.push({
      nombre: asig.nombre,
      promedio: promedioAsig,
      nivel: clasificarDominioConcepto(promedioAsig),
      temasDomina,
      temasNoDomina,
      temasEnDesarrollo,
    });
  }

  return { nombreAlumno: estudiante.nombreCompleto, asignaturas: resultado };
}
