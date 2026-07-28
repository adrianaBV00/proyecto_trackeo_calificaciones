import { db } from '../data/db.js';
import { validateAreaName, validateUmbrales, validatePonderaciones } from './validationService.js';

/**
 * Servicio para gestión de áreas de evaluación, ponderaciones y umbrales del semáforo.
 */

/**
 * Obtiene las áreas de evaluación del maestro.
 * @returns {Promise<Array<{ id, nombre, createdAt }>>}
 */
export async function getAreasEvaluacion() {
  return await db.areasEvaluacion.toArray();
}

/**
 * Crea una nueva área de evaluación.
 * @param {string} nombre - 1-50 caracteres, no solo espacios
 * @returns {Promise<string>} ID creado
 */
export async function createAreaEvaluacion(nombre) {
  // Validar nombre
  const validation = validateAreaName(nombre);
  if (!validation.valid) {
    throw new Error(validation.error);
  }

  const nombreTrimmed = nombre.trim();

  // Verificar duplicado (case-insensitive)
  const existingAreas = await db.areasEvaluacion.toArray();
  const duplicate = existingAreas.find(
    area => area.nombre.trim().toLowerCase() === nombreTrimmed.toLowerCase()
  );

  if (duplicate) {
    throw new Error('El nombre del área ya está en uso');
  }

  // Crear área
  const id = await db.areasEvaluacion.add({
    nombre: nombreTrimmed,
    createdAt: new Date().toISOString()
  });

  return String(id);
}

/**
 * Elimina un área de evaluación sin calificaciones asociadas.
 * @param {string} areaId
 * @returns {Promise<void>}
 */
export async function deleteAreaEvaluacion(areaId) {
  // Verificar que el área existe
  const area = await db.areasEvaluacion.get(Number(areaId) || areaId);
  if (!area) {
    throw new Error('El área de evaluación no existe');
  }

  // Verificar si hay ponderaciones que referencian este areaId
  const ponderacionesConArea = await db.ponderaciones
    .where('areaId')
    .equals(String(areaId))
    .toArray();

  if (ponderacionesConArea.length > 0) {
    // Verificar si hay calificaciones para las materias/bimestres con esas ponderaciones
    const materiasIds = [...new Set(ponderacionesConArea.map(p => p.materiaId))];

    for (const materiaId of materiasIds) {
      // Buscar evaluaciones del tema/materia
      const evaluaciones = await db.evaluaciones
        .where('temaId')
        .equals(materiaId)
        .toArray();

      if (evaluaciones.length > 0) {
        // Verificar si alguna evaluación tiene calificaciones
        const evaluacionIds = evaluaciones.map(e => e.id);
        for (const evalId of evaluacionIds) {
          const calificacion = await db.calificaciones
            .where('evaluacionId')
            .equals(evalId)
            .first();

          if (calificacion) {
            throw new Error('No se puede eliminar un área con calificaciones registradas');
          }
        }
      }
    }
  }

  // Eliminar el área
  await db.areasEvaluacion.delete(Number(areaId) || areaId);
}

/**
 * Obtiene ponderaciones para una materia y bimestre.
 * @param {string} materiaId
 * @param {number} bimestre
 * @returns {Promise<Array<{ areaId, peso }>>}
 */
export async function getPonderaciones(materiaId, bimestre) {
  const registros = await db.ponderaciones
    .where('[materiaId+bimestre]')
    .equals([materiaId, bimestre])
    .toArray();

  return registros.map(r => ({ areaId: r.areaId, peso: r.peso }));
}

/**
 * Guarda ponderaciones (suma debe ser 100%).
 * @param {string} materiaId
 * @param {number} bimestre
 * @param {Array<{ areaId: string, peso: number }>} pesos
 * @returns {Promise<void>}
 */
export async function savePonderaciones(materiaId, bimestre, pesos) {
  // Validar que la suma sea exactamente 100%
  const pesosValues = pesos.map(p => p.peso);
  const validation = validatePonderaciones(pesosValues);
  if (!validation.valid) {
    throw new Error(validation.error);
  }

  // Eliminar ponderaciones existentes para esta combinación materia+bimestre
  const existing = await db.ponderaciones
    .where('[materiaId+bimestre]')
    .equals([materiaId, bimestre])
    .toArray();

  const existingIds = existing.map(r => r.id);
  if (existingIds.length > 0) {
    await db.ponderaciones.bulkDelete(existingIds);
  }

  // Insertar nuevas ponderaciones
  const records = pesos.map(p => ({
    materiaId,
    bimestre,
    areaId: String(p.areaId),
    peso: p.peso
  }));

  await db.ponderaciones.bulkAdd(records);
}

/**
 * Obtiene los umbrales del semáforo configurados.
 * @returns {Promise<{ verde: number, amarillo: number }>}
 */
export async function getUmbrales() {
  const verdeConfig = await db.configuracion.get('umbral_verde');
  const amarilloConfig = await db.configuracion.get('umbral_amarillo');

  return {
    verde: verdeConfig ? Number(verdeConfig.valor) : 8,
    amarillo: amarilloConfig ? Number(amarilloConfig.valor) : 6
  };
}

/**
 * Guarda umbrales del semáforo (verde > amarillo, ambos 0-10).
 * @param {{ verde: number, amarillo: number }} umbrales
 * @returns {Promise<void>}
 */
export async function saveUmbrales(umbrales) {
  // Validar umbrales
  const validation = validateUmbrales(umbrales);
  if (!validation.valid) {
    throw new Error(validation.error);
  }

  // Guardar como pares clave-valor en tabla configuracion
  await db.configuracion.put({ clave: 'umbral_verde', valor: String(umbrales.verde) });
  await db.configuracion.put({ clave: 'umbral_amarillo', valor: String(umbrales.amarillo) });
}
