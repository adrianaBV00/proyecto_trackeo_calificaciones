import { db } from '../data/db.js';
import { LIMITS_NUEVOS } from '../data/constants.js';

/**
 * Servicio para gestión de planeación semanal integrada con currículo SEP.
 */

/**
 * Obtiene la planeación semanal de un grupo para una semana específica.
 * Consulta las celdas por [grupoId+fechaSemana] y para cada celda obtiene sus vínculos.
 * @param {string} grupoId
 * @param {string} fechaInicioSemana - YYYY-MM-DD (lunes)
 * @returns {Promise<Object>} planeación de la semana con celdas y vínculos
 */
export async function obtenerPlaneacionSemanal(grupoId, fechaInicioSemana) {
  try {
    if (!grupoId) {
      throw new Error('El grupo es requerido');
    }
    if (!fechaInicioSemana) {
      throw new Error('La fecha de inicio de semana es requerida');
    }

    const celdas = await db.planeacionCeldas
      .where('[grupoId+fechaSemana]')
      .equals([grupoId, fechaInicioSemana])
      .toArray();

    // Para cada celda, obtener sus vínculos con aprendizajes
    const celdasConVinculos = await Promise.all(
      celdas.map(async (celda) => {
        const vinculos = await db.planeacionVinculos
          .where('celdaId')
          .equals(celda.id)
          .toArray();
        return { ...celda, vinculos };
      })
    );

    return {
      grupoId,
      fechaSemana: fechaInicioSemana,
      celdas: celdasConVinculos
    };
  } catch (error) {
    if (error.message.includes('es requerido') || error.message.includes('es requerida')) {
      throw error;
    }
    throw new Error(`Error al obtener la planeación semanal: ${error.message}`, { cause: error });
  }
}

/**
 * Vincula aprendizajes esperados a una celda de planeación.
 * Valida que se vinculen entre 1 y 10 aprendizajes por celda.
 * Primero elimina vínculos existentes de la celda, luego crea los nuevos.
 * @param {string} celdaId
 * @param {Array<string>} aprendizajeIds - 1 to 10 IDs
 * @returns {Promise<void>}
 */
export async function vincularAprendizajes(celdaId, aprendizajeIds) {
  try {
    if (!celdaId) {
      throw new Error('El ID de celda es requerido');
    }
    if (!aprendizajeIds || !Array.isArray(aprendizajeIds)) {
      throw new Error('Los IDs de aprendizajes son requeridos y deben ser un arreglo');
    }
    if (aprendizajeIds.length < 1 || aprendizajeIds.length > LIMITS_NUEVOS.MAX_APRENDIZAJES_POR_CELDA) {
      throw new Error(`Se deben vincular entre 1 y ${LIMITS_NUEVOS.MAX_APRENDIZAJES_POR_CELDA} aprendizajes por celda`);
    }

    // Verificar que la celda existe
    const celda = await db.planeacionCeldas.get(celdaId);
    if (!celda) {
      throw new Error('La celda de planeación no existe');
    }

    // Eliminar vínculos existentes de la celda
    await db.planeacionVinculos
      .where('celdaId')
      .equals(celdaId)
      .delete();

    // Crear nuevos vínculos
    const nuevosVinculos = aprendizajeIds.map((aprendizajeId) => ({
      id: crypto.randomUUID(),
      celdaId,
      aprendizajeId,
      trabajado: false,
      fechaTrabajado: null
    }));

    await db.planeacionVinculos.bulkAdd(nuevosVinculos);
  } catch (error) {
    if (
      error.message.includes('es requerido') ||
      error.message.includes('son requeridos') ||
      error.message.includes('Se deben vincular') ||
      error.message.includes('no existe')
    ) {
      throw error;
    }
    throw new Error(`Error al vincular aprendizajes: ${error.message}`, { cause: error });
  }
}

/**
 * Marca un vínculo de aprendizaje como trabajado.
 * Actualiza el registro estableciendo trabajado=true y fechaTrabajado a la fecha actual.
 * @param {string} vinculoId
 * @returns {Promise<void>}
 */
export async function marcarTrabajado(vinculoId) {
  try {
    if (!vinculoId) {
      throw new Error('El ID del vínculo es requerido');
    }

    const vinculo = await db.planeacionVinculos.get(vinculoId);
    if (!vinculo) {
      throw new Error('El vínculo de planeación no existe');
    }

    await db.planeacionVinculos.update(vinculoId, {
      trabajado: true,
      fechaTrabajado: new Date().toISOString().split('T')[0]
    });
  } catch (error) {
    if (error.message.includes('es requerido') || error.message.includes('no existe')) {
      throw error;
    }
    throw new Error(`Error al marcar como trabajado: ${error.message}`, { cause: error });
  }
}

/**
 * Duplica la planeación de una semana a otra.
 * Copia celdas y vínculos de la semana origen a la semana destino,
 * reseteando el estado "trabajado" en todos los vínculos copiados.
 * @param {string} grupoId
 * @param {string} fechaSemanaOrigen - YYYY-MM-DD
 * @param {string} fechaSemanaDestino - YYYY-MM-DD
 * @returns {Promise<void>}
 */
export async function duplicarSemana(grupoId, fechaSemanaOrigen, fechaSemanaDestino) {
  try {
    if (!grupoId) {
      throw new Error('El grupo es requerido');
    }
    if (!fechaSemanaOrigen) {
      throw new Error('La fecha de semana origen es requerida');
    }
    if (!fechaSemanaDestino) {
      throw new Error('La fecha de semana destino es requerida');
    }
    if (fechaSemanaOrigen === fechaSemanaDestino) {
      throw new Error('La semana origen y destino no pueden ser la misma');
    }

    // Obtener celdas de la semana origen
    const celdasOrigen = await db.planeacionCeldas
      .where('[grupoId+fechaSemana]')
      .equals([grupoId, fechaSemanaOrigen])
      .toArray();

    if (celdasOrigen.length === 0) {
      throw new Error('No se encontró planeación en la semana origen');
    }

    // Copiar celdas y sus vínculos a la semana destino
    for (const celdaOrigen of celdasOrigen) {
      const nuevaCeldaId = crypto.randomUUID();
      const nuevaCelda = {
        id: nuevaCeldaId,
        grupoId,
        fechaSemana: fechaSemanaDestino,
        dia: celdaOrigen.dia,
        asignatura: celdaOrigen.asignatura,
        createdAt: new Date().toISOString()
      };

      await db.planeacionCeldas.add(nuevaCelda);

      // Obtener vínculos de la celda origen
      const vinculosOrigen = await db.planeacionVinculos
        .where('celdaId')
        .equals(celdaOrigen.id)
        .toArray();

      // Copiar vínculos sin estado "trabajado"
      const nuevosVinculos = vinculosOrigen.map((vinculo) => ({
        id: crypto.randomUUID(),
        celdaId: nuevaCeldaId,
        aprendizajeId: vinculo.aprendizajeId,
        trabajado: false,
        fechaTrabajado: null
      }));

      if (nuevosVinculos.length > 0) {
        await db.planeacionVinculos.bulkAdd(nuevosVinculos);
      }
    }
  } catch (error) {
    if (
      error.message.includes('es requerido') ||
      error.message.includes('es requerida') ||
      error.message.includes('no pueden ser la misma') ||
      error.message.includes('No se encontró')
    ) {
      throw error;
    }
    throw new Error(`Error al duplicar semana: ${error.message}`, { cause: error });
  }
}

/**
 * Calcula la cobertura curricular de un grupo para un grado y asignatura.
 * Obtiene el total de aprendizajes esperados del catálogo y cuenta cuántos
 * han sido marcados como trabajados en los vínculos de planeación del grupo.
 * @param {string} grupoId
 * @param {string} grado
 * @param {string} asignatura
 * @returns {Promise<{trabajados: number, total: number, porcentaje: number}>}
 */
export async function calcularCoberturaCurricular(grupoId, grado, asignatura) {
  try {
    if (!grupoId) {
      throw new Error('El grupo es requerido');
    }
    if (!grado) {
      throw new Error('El grado es requerido');
    }
    if (!asignatura) {
      throw new Error('La asignatura es requerida');
    }

    // Obtener total de aprendizajes esperados para el grado y asignatura
    const aprendizajes = await db.aprendizajesEsperados
      .where('[grado+asignatura]')
      .equals([grado, asignatura])
      .toArray();

    const total = aprendizajes.length;

    if (total === 0) {
      return { trabajados: 0, total: 0, porcentaje: 0 };
    }

    // Obtener todas las celdas del grupo
    const celdas = await db.planeacionCeldas
      .where('grupoId')
      .equals(grupoId)
      .toArray();

    const celdaIds = celdas.map((c) => c.id);

    // Obtener vínculos trabajados de esas celdas
    const aprendizajeIds = aprendizajes.map((a) => a.id);
    const aprendizajesTrabajados = new Set();

    for (const celdaId of celdaIds) {
      const vinculos = await db.planeacionVinculos
        .where('celdaId')
        .equals(celdaId)
        .toArray();

      for (const vinculo of vinculos) {
        if (vinculo.trabajado && aprendizajeIds.includes(vinculo.aprendizajeId)) {
          aprendizajesTrabajados.add(vinculo.aprendizajeId);
        }
      }
    }

    const trabajados = aprendizajesTrabajados.size;
    const porcentaje = total > 0 ? Math.round((trabajados / total) * 100) : 0;

    return { trabajados, total, porcentaje };
  } catch (error) {
    if (error.message.includes('es requerido') || error.message.includes('es requerida')) {
      throw error;
    }
    throw new Error(`Error al calcular cobertura curricular: ${error.message}`, { cause: error });
  }
}
