import { db } from '../data/db';

/**
 * Servicio para datos institucionales de la escuela.
 * Gestiona nombre de escuela, CCT y nombre del maestro
 * almacenados en la tabla configuracion (clave-valor).
 */

/**
 * Valida el formato del CCT (10 caracteres alfanuméricos).
 * Retorna true si está vacío (campo opcional) o si cumple el formato.
 * Función pura — sin efectos secundarios.
 * @param {string} cct
 * @returns {boolean}
 */
export function validarCCT(cct) {
  if (typeof cct !== 'string') {
    return false;
  }
  // CCT es opcional — si está vacío es válido
  if (cct.trim().length === 0) {
    return true;
  }
  return /^[A-Za-z0-9]{10}$/.test(cct);
}

/**
 * Obtiene datos de escuela desde tabla configuracion.
 * @returns {Promise<{nombreEscuela: string|null, cct: string|null, nombreMaestro: string|null}>}
 */
export async function getDatosEscuela() {
  const nombreRecord = await db.configuracion.get('nombre_escuela');
  const cctRecord = await db.configuracion.get('cct_escuela');
  const maestroRecord = await db.configuracion.get('nombre_maestro');

  return {
    nombreEscuela: nombreRecord ? nombreRecord.valor : null,
    cct: cctRecord ? cctRecord.valor : null,
    nombreMaestro: maestroRecord ? maestroRecord.valor : null
  };
}

/**
 * Guarda datos de escuela en tabla configuracion.
 * @param {{nombreEscuela: string, cct: string, nombreMaestro: string}} datos
 * @throws {Error} si CCT tiene valor pero no tiene formato válido
 */
export async function saveDatosEscuela(datos) {
  // CCT es opcional, pero si tiene valor debe ser válido
  if (datos.cct && datos.cct.trim().length > 0 && !validarCCT(datos.cct)) {
    throw new Error('El CCT debe tener exactamente 10 caracteres alfanuméricos');
  }

  await db.configuracion.put({ clave: 'nombre_escuela', valor: datos.nombreEscuela });
  await db.configuracion.put({ clave: 'cct_escuela', valor: datos.cct || '' });
  await db.configuracion.put({ clave: 'nombre_maestro', valor: datos.nombreMaestro });
}
