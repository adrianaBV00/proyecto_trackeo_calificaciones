import { db } from '../data/db.js';
import { LIMITS_NUEVOS } from '../data/constants.js';

/**
 * Servicio CRUD para gestión de listas de cotejo.
 * Permite crear, aplicar, consultar historial y calcular cumplimiento.
 */

/**
 * Valida los datos de una lista de cotejo.
 * @param {string} nombre - Nombre de la lista
 * @param {Array<string>} items - Ítems de la lista
 * @throws {Error} Si la validación falla
 */
function validarListaCotejo(nombre, items) {
  if (!nombre || nombre.trim().length === 0) {
    throw new Error('El nombre de la lista de cotejo es requerido');
  }
  if (nombre.trim().length > LIMITS_NUEVOS.MAX_NOMBRE_COTEJO) {
    throw new Error(`El nombre no puede exceder ${LIMITS_NUEVOS.MAX_NOMBRE_COTEJO} caracteres`);
  }
  if (!items || !Array.isArray(items) || items.length === 0) {
    throw new Error('La lista debe tener al menos un ítem');
  }
  if (items.length > LIMITS_NUEVOS.MAX_ITEMS_COTEJO) {
    throw new Error(`La lista no puede tener más de ${LIMITS_NUEVOS.MAX_ITEMS_COTEJO} ítems`);
  }
  for (let i = 0; i < items.length; i++) {
    const item = items[i];
    if (!item || item.trim().length === 0) {
      throw new Error(`El ítem ${i + 1} no puede estar vacío`);
    }
    if (item.trim().length > LIMITS_NUEVOS.MAX_ITEM_CHARS) {
      throw new Error(`El ítem ${i + 1} no puede exceder ${LIMITS_NUEVOS.MAX_ITEM_CHARS} caracteres`);
    }
  }
}

/**
 * Crea una nueva lista de cotejo con sus ítems.
 * @param {Object} lista - { nombre, items[], grupoId }
 * @returns {Promise<string>} id de la lista creada
 */
export async function crearListaCotejo(lista) {
  try {
    const { nombre, items, grupoId } = lista;

    if (!grupoId) {
      throw new Error('El grupo es requerido para crear una lista de cotejo');
    }

    validarListaCotejo(nombre, items);

    const now = new Date().toISOString();
    const listaId = crypto.randomUUID();

    const listaRecord = {
      id: listaId,
      nombre: nombre.trim(),
      grupoId,
      esPlantilla: false,
      createdAt: now
    };

    const itemRecords = items.map((descripcion, index) => ({
      id: crypto.randomUUID(),
      listaCotejoId: listaId,
      descripcion: descripcion.trim(),
      orden: index + 1
    }));

    await db.transaction('rw', db.listasCotejo, db.listasCotejoItems, async () => {
      await db.listasCotejo.add(listaRecord);
      await db.listasCotejoItems.bulkAdd(itemRecords);
    });

    return listaId;
  } catch (error) {
    if (error.message.includes('requerido') ||
        error.message.includes('exceder') ||
        error.message.includes('vacío') ||
        error.message.includes('debe tener') ||
        error.message.includes('no puede')) {
      throw error;
    }
    throw new Error(`Error al crear la lista de cotejo: ${error.message}`, { cause: error });
  }
}

/**
 * Guarda un registro de aplicación de lista de cotejo.
 * @param {string} listaId - ID de la lista de cotejo
 * @param {string} grupoId - ID del grupo
 * @param {Object} registros - { [estudianteId]: [boolean] } estado de cada ítem por estudiante
 * @returns {Promise<string>} id del registro guardado
 */
export async function guardarRegistroCotejo(listaId, grupoId, registros) {
  try {
    if (!listaId) {
      throw new Error('El ID de la lista de cotejo es requerido');
    }
    if (!grupoId) {
      throw new Error('El ID del grupo es requerido');
    }
    if (!registros || typeof registros !== 'object' || Object.keys(registros).length === 0) {
      throw new Error('Los registros de los estudiantes son requeridos');
    }

    // Verificar que la lista existe
    const lista = await db.listasCotejo.get(listaId);
    if (!lista) {
      throw new Error('La lista de cotejo no fue encontrada');
    }

    // Obtener los ítems de la lista
    const items = await db.listasCotejoItems
      .where('listaCotejoId')
      .equals(listaId)
      .sortBy('orden');

    const now = new Date().toISOString();
    const fecha = now.split('T')[0]; // YYYY-MM-DD
    const registroId = crypto.randomUUID();

    const registroRecord = {
      id: registroId,
      listaCotejoId: listaId,
      grupoId,
      fecha,
      createdAt: now
    };

    const detalleRecords = [];
    for (const [estudianteId, marcados] of Object.entries(registros)) {
      if (!Array.isArray(marcados)) continue;
      for (let i = 0; i < items.length; i++) {
        detalleRecords.push({
          id: crypto.randomUUID(),
          registroCotejoId: registroId,
          estudianteId,
          itemId: items[i].id,
          cumplido: Boolean(marcados[i])
        });
      }
    }

    await db.transaction('rw', db.registrosCotejo, db.registrosCotejoDetalle, async () => {
      await db.registrosCotejo.add(registroRecord);
      await db.registrosCotejoDetalle.bulkAdd(detalleRecords);
    });

    return registroId;
  } catch (error) {
    if (error.message.includes('requerido') ||
        error.message.includes('no fue encontrada')) {
      throw error;
    }
    throw new Error(`Error al guardar el registro de cotejo: ${error.message}`, { cause: error });
  }
}

/**
 * Obtiene el historial de aplicaciones de una lista de cotejo.
 * @param {string} listaId - ID de la lista de cotejo
 * @param {number} limite - últimas N aplicaciones (default 30)
 * @returns {Promise<Array>} historial con porcentajes por fecha
 */
export async function obtenerHistorialCotejo(listaId, limite = LIMITS_NUEVOS.MAX_HISTORIAL_COTEJO_FECHAS) {
  try {
    if (!listaId) {
      throw new Error('El ID de la lista de cotejo es requerido');
    }

    // Obtener los ítems de la lista para calcular totalItems
    const items = await db.listasCotejoItems
      .where('listaCotejoId')
      .equals(listaId)
      .toArray();

    const totalItems = items.length;

    // Obtener registros ordenados por fecha descendente
    const registros = await db.registrosCotejo
      .where('listaCotejoId')
      .equals(listaId)
      .reverse()
      .sortBy('fecha');

    // Limitar al número solicitado
    const registrosLimitados = registros.slice(0, limite);

    // Para cada registro, obtener detalles y calcular porcentaje
    const historial = [];
    for (const registro of registrosLimitados) {
      const detalles = await db.registrosCotejoDetalle
        .where('registroCotejoId')
        .equals(registro.id)
        .toArray();

      // Construir registros por estudiante
      const registrosPorEstudiante = {};
      for (const detalle of detalles) {
        if (!registrosPorEstudiante[detalle.estudianteId]) {
          registrosPorEstudiante[detalle.estudianteId] = [];
        }
        registrosPorEstudiante[detalle.estudianteId].push(detalle.cumplido);
      }

      const porcentaje = calcularPorcentajeCumplimiento(registrosPorEstudiante, totalItems);

      historial.push({
        id: registro.id,
        fecha: registro.fecha,
        grupoId: registro.grupoId,
        porcentaje,
        totalEstudiantes: Object.keys(registrosPorEstudiante).length,
        detalles: registrosPorEstudiante
      });
    }

    return historial;
  } catch (error) {
    if (error.message.includes('requerido')) {
      throw error;
    }
    throw new Error(`Error al obtener el historial de cotejo: ${error.message}`, { cause: error });
  }
}

/**
 * Calcula el porcentaje de cumplimiento general de una aplicación de lista de cotejo.
 * Fórmula: (totalMarcados / (totalEstudiantes × totalItems)) × 100
 * @param {Object} registros - { [estudianteId]: [boolean] }
 * @param {number} totalItems - cantidad de ítems en la lista
 * @returns {number} porcentaje de cumplimiento (0-100), redondeado
 */
export function calcularPorcentajeCumplimiento(registros, totalItems) {
  if (!registros || typeof registros !== 'object') return 0;

  const estudianteIds = Object.keys(registros);
  if (estudianteIds.length === 0 || totalItems === 0) return 0;

  const totalPosible = estudianteIds.length * totalItems;
  const totalMarcados = estudianteIds.reduce((sum, id) => {
    const marcados = registros[id];
    if (!Array.isArray(marcados)) return sum;
    return sum + marcados.filter(Boolean).length;
  }, 0);

  return Math.round((totalMarcados / totalPosible) * 100);
}

/**
 * Edita una lista de cotejo existente (nombre y/o ítems).
 * @param {string} listaId - ID de la lista a editar
 * @param {Object} datos - { nombre?, items?[] }
 * @returns {Promise<void>}
 */
export async function editarListaCotejo(listaId, datos) {
  try {
    if (!listaId) {
      throw new Error('El ID de la lista de cotejo es requerido');
    }

    const lista = await db.listasCotejo.get(listaId);
    if (!lista) {
      throw new Error('La lista de cotejo no fue encontrada');
    }

    const { nombre, items } = datos;

    // Validar si se proporcionan nombre o items
    if (nombre !== undefined) {
      if (!nombre || nombre.trim().length === 0) {
        throw new Error('El nombre de la lista de cotejo es requerido');
      }
      if (nombre.trim().length > LIMITS_NUEVOS.MAX_NOMBRE_COTEJO) {
        throw new Error(`El nombre no puede exceder ${LIMITS_NUEVOS.MAX_NOMBRE_COTEJO} caracteres`);
      }
    }

    if (items !== undefined) {
      if (!Array.isArray(items) || items.length === 0) {
        throw new Error('La lista debe tener al menos un ítem');
      }
      if (items.length > LIMITS_NUEVOS.MAX_ITEMS_COTEJO) {
        throw new Error(`La lista no puede tener más de ${LIMITS_NUEVOS.MAX_ITEMS_COTEJO} ítems`);
      }
      for (let i = 0; i < items.length; i++) {
        const item = items[i];
        if (!item || item.trim().length === 0) {
          throw new Error(`El ítem ${i + 1} no puede estar vacío`);
        }
        if (item.trim().length > LIMITS_NUEVOS.MAX_ITEM_CHARS) {
          throw new Error(`El ítem ${i + 1} no puede exceder ${LIMITS_NUEVOS.MAX_ITEM_CHARS} caracteres`);
        }
      }
    }

    await db.transaction('rw', db.listasCotejo, db.listasCotejoItems, async () => {
      // Actualizar nombre si se proporcionó
      if (nombre !== undefined) {
        await db.listasCotejo.update(listaId, { nombre: nombre.trim() });
      }

      // Actualizar ítems si se proporcionaron
      if (items !== undefined) {
        // Eliminar ítems anteriores
        await db.listasCotejoItems
          .where('listaCotejoId')
          .equals(listaId)
          .delete();

        // Crear nuevos ítems
        const itemRecords = items.map((descripcion, index) => ({
          id: crypto.randomUUID(),
          listaCotejoId: listaId,
          descripcion: descripcion.trim(),
          orden: index + 1
        }));

        await db.listasCotejoItems.bulkAdd(itemRecords);
      }
    });
  } catch (error) {
    if (error.message.includes('requerido') ||
        error.message.includes('exceder') ||
        error.message.includes('vacío') ||
        error.message.includes('no fue encontrada') ||
        error.message.includes('debe tener') ||
        error.message.includes('no puede')) {
      throw error;
    }
    throw new Error(`Error al editar la lista de cotejo: ${error.message}`, { cause: error });
  }
}

/**
 * Elimina una lista de cotejo. Si tiene historial de registros, retorna indicación.
 * @param {string} listaId - ID de la lista a eliminar
 * @returns {Promise<{eliminada: boolean, tieneHistorial: boolean}>}
 */
export async function eliminarListaCotejo(listaId) {
  try {
    if (!listaId) {
      throw new Error('El ID de la lista de cotejo es requerido');
    }

    const lista = await db.listasCotejo.get(listaId);
    if (!lista) {
      throw new Error('La lista de cotejo no fue encontrada');
    }

    // Verificar si tiene registros de historial
    const registros = await db.registrosCotejo
      .where('listaCotejoId')
      .equals(listaId)
      .toArray();

    if (registros.length > 0) {
      return { eliminada: false, tieneHistorial: true };
    }

    // Eliminar lista, ítems y registros relacionados
    await db.transaction('rw', db.listasCotejo, db.listasCotejoItems, async () => {
      await db.listasCotejoItems
        .where('listaCotejoId')
        .equals(listaId)
        .delete();

      await db.listasCotejo.delete(listaId);
    });

    return { eliminada: true, tieneHistorial: false };
  } catch (error) {
    if (error.message.includes('requerido') ||
        error.message.includes('no fue encontrada')) {
      throw error;
    }
    throw new Error(`Error al eliminar la lista de cotejo: ${error.message}`, { cause: error });
  }
}
