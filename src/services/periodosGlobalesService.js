import { db } from '../data/db.js';

/**
 * Servicio compartido para carga dinámica de periodos.
 * Resuelve Bug 4: los hooks useReportes y useHeatmap ignoran periodosGlobales
 * y usan un mapeo fijo de mes→bimestre (1-5).
 *
 * Este servicio:
 * 1. Carga periodosGlobales filtrados por el ciclo escolar activo
 * 2. Determina el periodo activo comparando la fecha actual con los rangos fechaInicio/fechaFin
 * 3. Ofrece fallback al mapeo de 5 bimestres cuando no hay periodos configurados
 */

/**
 * Mapeo fijo de mes a bimestre (fallback cuando no hay periodos configurados).
 * Ciclo escolar: agosto-julio.
 * - Bimestre 1: agosto-septiembre (meses 8-9)
 * - Bimestre 2: octubre-noviembre (meses 10-11)
 * - Bimestre 3: diciembre-enero (meses 12, 1)
 * - Bimestre 4: febrero-marzo (meses 2-3)
 * - Bimestre 5: abril-julio (meses 4-7)
 *
 * @param {number} [month] - Mes (1-12). Si no se pasa, usa el mes actual.
 * @returns {number} Bimestre activo (1-5)
 */
export function getBimestreActivoFallback(month) {
  const m = month !== undefined ? month : new Date().getMonth() + 1;
  if (m >= 8 && m <= 9) return 1;
  if (m >= 10 && m <= 11) return 2;
  if (m === 12 || m === 1) return 3;
  if (m >= 2 && m <= 3) return 4;
  return 5;
}

/**
 * Genera la lista de 5 bimestres por defecto (fallback).
 * @returns {Array<{ id: number, nombre: string }>}
 */
export function getBimestresFallback() {
  return [
    { id: 1, nombre: 'Bimestre 1' },
    { id: 2, nombre: 'Bimestre 2' },
    { id: 3, nombre: 'Bimestre 3' },
    { id: 4, nombre: 'Bimestre 4' },
    { id: 5, nombre: 'Bimestre 5' },
  ];
}

/**
 * Obtiene el ciclo escolar activo (aquel cuya fechaFin es posterior a hoy).
 * @returns {Promise<object|null>} Ciclo escolar activo o null si no hay ninguno
 */
export async function getCicloEscolarActivo() {
  const hoy = new Date().toISOString().split('T')[0];
  const ciclos = await db.ciclosEscolares.toArray();
  // Encontrar el ciclo cuya fechaFin es futura (mismo criterio que SeccionCicloEscolar)
  return ciclos.find(c => c.fechaFin >= hoy) || null;
}

/**
 * Carga los periodos globales del ciclo escolar activo.
 * @param {number} [cicloEscolarId] - ID del ciclo escolar. Si no se pasa, detecta el activo.
 * @returns {Promise<Array<{ id: number, cicloEscolarId: number, nombre: string, fechaInicio: string, fechaFin: string }>>}
 */
export async function getPeriodosGlobales(cicloEscolarId) {
  let cicloId = cicloEscolarId;

  if (cicloId === undefined || cicloId === null) {
    const cicloActivo = await getCicloEscolarActivo();
    if (!cicloActivo) return [];
    cicloId = cicloActivo.id;
  }

  const periodos = await db.periodosGlobales
    .where('cicloEscolarId')
    .equals(cicloId)
    .toArray();

  // Ordenar por fechaInicio para garantizar orden cronológico
  return periodos.sort((a, b) => a.fechaInicio.localeCompare(b.fechaInicio));
}

/**
 * Determina el periodo activo basándose en la fecha actual dentro de los rangos configurados.
 * @param {Array<{ id: number, nombre: string, fechaInicio: string, fechaFin: string }>} periodos
 * @param {Date} [fecha] - Fecha a evaluar. Si no se pasa, usa la fecha actual.
 * @returns {object|null} El periodo cuyo rango contiene la fecha, o null si ninguno coincide.
 */
export function determinarPeriodoActivo(periodos, fecha) {
  if (!periodos || periodos.length === 0) return null;

  const fechaObj = fecha || new Date();
  const fechaStr = fechaObj.toISOString().split('T')[0];

  for (const periodo of periodos) {
    if (fechaStr >= periodo.fechaInicio && fechaStr <= periodo.fechaFin) {
      return periodo;
    }
  }

  // Si la fecha actual no cae en ningún rango, retornar el primer periodo
  // (puede pasar en vacaciones entre periodos)
  return periodos[0];
}

/**
 * Carga periodos dinámicos y determina el periodo activo.
 * Si hay periodos configurados en periodosGlobales para el ciclo activo, los retorna.
 * Si no hay periodos configurados, hace fallback a 5 bimestres.
 *
 * @param {number} [cicloEscolarId] - ID del ciclo escolar (opcional, auto-detecta el activo)
 * @param {Date} [fecha] - Fecha para determinar periodo activo (opcional, usa la actual)
 * @returns {Promise<{ periodos: Array<{ id: number|string, nombre: string, fechaInicio?: string, fechaFin?: string }>, periodoActivo: object, esFallback: boolean }>}
 */
export async function getPeriodosYActivo(cicloEscolarId, fecha) {
  const periodosGlobales = await getPeriodosGlobales(cicloEscolarId);

  if (periodosGlobales.length > 0) {
    // Hay periodos configurados dinámicamente
    const periodoActivo = determinarPeriodoActivo(periodosGlobales, fecha);
    return {
      periodos: periodosGlobales,
      periodoActivo,
      esFallback: false,
    };
  }

  // Fallback: 5 bimestres con mapeo fijo de mes
  const bimestres = getBimestresFallback();
  const bimestreActivoNum = getBimestreActivoFallback(
    fecha ? fecha.getMonth() + 1 : undefined
  );
  const periodoActivo = bimestres.find(b => b.id === bimestreActivoNum);

  return {
    periodos: bimestres,
    periodoActivo,
    esFallback: true,
  };
}
