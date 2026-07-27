import { db } from '../data/db.js';

/**
 * Servicio para transformar datos de reporte según agrupaciones de asignaturas.
 */

/**
 * Aplica agrupaciones a una lista de calificaciones por asignatura.
 * Función pura: las asignaturas miembro de una agrupación se reemplazan
 * por una sola entrada con el promedio del grupo.
 *
 * @param {Array<{asignaturaId: string, nombre: string, promedio: number|null}>} calificaciones
 * @param {Array<{id: string, nombre: string, asignaturaIds: string[]}>} agrupaciones
 * @returns {Array<{nombre: string, promedio: number|null, esAgrupacion: boolean}>}
 */
export function aplicarAgrupaciones(calificaciones, agrupaciones) {
  if (!Array.isArray(calificaciones) || !Array.isArray(agrupaciones)) {
    return [];
  }

  // Build a set of all asignaturaIds that belong to any grouping
  const agrupadas = new Set();
  for (const agrupacion of agrupaciones) {
    if (Array.isArray(agrupacion.asignaturaIds)) {
      for (const id of agrupacion.asignaturaIds) {
        agrupadas.add(String(id));
      }
    }
  }

  // Non-grouped subjects: keep original data
  const noAgrupadas = calificaciones
    .filter(c => !agrupadas.has(String(c.asignaturaId)))
    .map(c => ({
      nombre: c.nombre,
      promedio: c.promedio,
      esAgrupacion: false
    }));

  // One entry per grouping with averaged promedio
  const entradas = agrupaciones.map(agrupacion => {
    const ids = Array.isArray(agrupacion.asignaturaIds)
      ? agrupacion.asignaturaIds.map(String)
      : [];

    // Collect promedios of member subjects that exist in calificaciones
    const promediosMiembros = [];
    for (const id of ids) {
      const cal = calificaciones.find(c => String(c.asignaturaId) === id);
      if (cal && cal.promedio !== null && cal.promedio !== undefined) {
        promediosMiembros.push(cal.promedio);
      }
    }

    // Calculate arithmetic mean; null if all members have null promedio
    let promedio = null;
    if (promediosMiembros.length > 0) {
      const suma = promediosMiembros.reduce((acc, val) => acc + val, 0);
      promedio = Math.round((suma / promediosMiembros.length) * 10) / 10;
    }

    return {
      nombre: agrupacion.nombre,
      promedio,
      esAgrupacion: true
    };
  });

  return [...noAgrupadas, ...entradas];
}

/**
 * Obtiene las agrupaciones configuradas con sus asignaturas miembro.
 * @returns {Promise<Array<{id: string, nombre: string, asignaturaIds: string[]}>>}
 */
export async function getAgrupacionesConAsignaturas() {
  const agrupaciones = await db.agrupacionAsignaturas.toArray();

  return agrupaciones.map(a => ({
    id: String(a.id),
    nombre: a.nombre,
    asignaturaIds: Array.isArray(a.asignaturasIds) ? a.asignaturasIds.map(String) : []
  }));
}
