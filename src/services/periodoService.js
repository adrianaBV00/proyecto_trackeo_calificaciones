import { db } from '../data/db.js';
import { SYNC_STATUS } from '../data/constants.js';

/**
 * Servicio para gestión de periodos del ciclo escolar.
 * Maneja la configuración de trimestres por grupo.
 */

/**
 * Obtiene la configuración de periodos de un grupo.
 * @param {string} grupoId
 * @returns {Promise<Array<{id: string, grupoId: string, periodoId: string, fechaInicio: string, fechaFin: string}>>}
 */
export async function obtenerPeriodosGrupo(grupoId) {
  if (!grupoId) {
    throw new Error('El grupo activo es requerido');
  }

  return await db.cicloEscolar
    .where('grupoId')
    .equals(grupoId)
    .toArray();
}

/**
 * Guarda o actualiza los periodos de un grupo.
 * Valida: fechaFin > fechaInicio, sin solapamientos entre trimestres.
 * @param {string} grupoId
 * @param {Array<{periodoId: string, fechaInicio: string, fechaFin: string}>} periodos
 * @returns {Promise<void>}
 */
export async function guardarPeriodosGrupo(grupoId, periodos) {
  if (!grupoId) {
    throw new Error('El grupo activo es requerido');
  }

  const validacion = validarPeriodos(periodos);
  if (!validacion.valido) {
    throw new Error(validacion.errores[0].mensaje);
  }

  // Upsert: para cada periodo, buscar si ya existe por [grupoId+periodoId]
  await db.transaction('rw', db.cicloEscolar, async () => {
    for (const periodo of periodos) {
      const existente = await db.cicloEscolar
        .where('[grupoId+periodoId]')
        .equals([grupoId, periodo.periodoId])
        .first();

      if (existente) {
        await db.cicloEscolar.update(existente.id, {
          fechaInicio: periodo.fechaInicio,
          fechaFin: periodo.fechaFin,
          syncStatus: SYNC_STATUS.PENDING
        });
      } else {
        await db.cicloEscolar.add({
          id: crypto.randomUUID(),
          grupoId,
          periodoId: periodo.periodoId,
          fechaInicio: periodo.fechaInicio,
          fechaFin: periodo.fechaFin,
          syncStatus: SYNC_STATUS.PENDING
        });
      }
    }
  });
}

/**
 * Valida que las fechas de los periodos no se solapen y que fechaFin > fechaInicio.
 * @param {Array<{periodoId: string, fechaInicio: string, fechaFin: string}>} periodos
 * @returns {{ valido: boolean, errores: Array<{periodoId: string, mensaje: string}> }}
 */
export function validarPeriodos(periodos) {
  const errores = [];

  if (!periodos || !Array.isArray(periodos)) {
    return { valido: false, errores: [{ periodoId: '', mensaje: 'Los periodos son requeridos' }] };
  }

  // Validar fechaFin > fechaInicio para cada periodo
  for (const periodo of periodos) {
    const inicio = new Date(periodo.fechaInicio);
    const fin = new Date(periodo.fechaFin);

    if (fin <= inicio) {
      errores.push({
        periodoId: periodo.periodoId,
        mensaje: 'La fecha de fin debe ser posterior a la fecha de inicio'
      });
    }
  }

  // Si hay errores de rango, retornar sin verificar solapamientos
  if (errores.length > 0) {
    return { valido: false, errores };
  }

  // Validar solapamientos entre periodos
  // Dos rangos [a1, a2] y [b1, b2] se solapan si a1 < b2 AND b1 < a2
  for (let i = 0; i < periodos.length; i++) {
    for (let j = i + 1; j < periodos.length; j++) {
      const a1 = new Date(periodos[i].fechaInicio);
      const a2 = new Date(periodos[i].fechaFin);
      const b1 = new Date(periodos[j].fechaInicio);
      const b2 = new Date(periodos[j].fechaFin);

      if (a1 < b2 && b1 < a2) {
        errores.push({
          periodoId: periodos[j].periodoId,
          mensaje: 'Las fechas no pueden solaparse con otro trimestre'
        });
      }
    }
  }

  return {
    valido: errores.length === 0,
    errores
  };
}

/**
 * Determina a qué periodo pertenece una fecha dada basándose en la configuración del grupo.
 * @param {string} grupoId
 * @param {string} fecha - Fecha ISO (YYYY-MM-DD)
 * @returns {Promise<string|null>} periodoId o null si no cae en ningún periodo
 */
export async function detectarPeriodoPorFecha(grupoId, fecha) {
  if (!grupoId) {
    throw new Error('El grupo activo es requerido');
  }

  const periodos = await obtenerPeriodosGrupo(grupoId);
  const fechaObj = new Date(fecha);

  for (const periodo of periodos) {
    const inicio = new Date(periodo.fechaInicio);
    const fin = new Date(periodo.fechaFin);

    if (fechaObj >= inicio && fechaObj <= fin) {
      return periodo.periodoId;
    }
  }

  return null;
}
