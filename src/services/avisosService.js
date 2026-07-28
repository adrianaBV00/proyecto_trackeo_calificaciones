import { db } from '../data/db.js';
import { LIMITS_NUEVOS } from '../data/constants.js';

/**
 * Servicio para gestión de avisos y recordatorios.
 * Genera avisos automáticos basados en eventos del calendario
 * y permite crear avisos personalizados.
 */

/**
 * Días de anticipación por tipo de evento para generación automática de avisos.
 */
const ANTICIPACIONES = {
  evaluacion: [3, 1],
  reunion_padres: [3, 1],
  cte: [7, 1],
  cierre_periodo: [3, 1]
};

/**
 * Resta días a una fecha y devuelve la fecha resultante en formato YYYY-MM-DD.
 * @param {string} fechaStr - Fecha en formato YYYY-MM-DD
 * @param {number} dias - Número de días a restar
 * @returns {string} Fecha resultante en formato YYYY-MM-DD
 */
function restarDias(fechaStr, dias) {
  const fecha = new Date(fechaStr + 'T00:00:00');
  fecha.setDate(fecha.getDate() - dias);
  return fecha.toISOString().split('T')[0];
}

/**
 * Obtiene la fecha actual en formato YYYY-MM-DD.
 * @returns {string}
 */
function obtenerFechaHoy() {
  return new Date().toISOString().split('T')[0];
}

/**
 * Genera avisos automáticos para los eventos próximos de un grupo.
 * No crea avisos duplicados (mismo eventoId + anticipacionDias).
 * Solo genera avisos cuya fecha sea hoy o en el futuro.
 * @param {string} grupoId
 * @returns {Promise<Array>} avisos generados automáticamente
 */
export async function generarAvisosAutomaticos(grupoId) {
  try {
    if (!grupoId) {
      throw new Error('El ID del grupo es requerido');
    }

    // Obtener eventos del calendario para el grupo
    const eventos = await db.eventosCalendario
      .where('grupoId')
      .equals(grupoId)
      .toArray();

    // Obtener avisos existentes para evitar duplicados
    const avisosExistentes = await db.avisos.toArray();

    const hoy = obtenerFechaHoy();
    const nuevosAvisos = [];

    for (const evento of eventos) {
      const diasAnticipacion = ANTICIPACIONES[evento.tipo];
      if (!diasAnticipacion) continue;

      for (const d of diasAnticipacion) {
        const fechaAviso = restarDias(evento.fecha, d);

        // Solo generar si la fecha del aviso es hoy o futura
        if (fechaAviso < hoy) continue;

        // Verificar que no exista un aviso duplicado
        const yaExiste = avisosExistentes.some(
          a => a.eventoId === evento.id && a.anticipacionDias === d
        );
        if (yaExiste) continue;

        const nuevoAviso = {
          id: crypto.randomUUID(),
          titulo: evento.nombre,
          tipo: evento.tipo,
          eventoId: evento.id,
          fechaHora: fechaAviso,
          descripcion: null,
          leido: false,
          esPersonalizado: false,
          anticipacionDias: d,
          createdAt: new Date().toISOString()
        };

        nuevosAvisos.push(nuevoAviso);
      }
    }

    // Insertar todos los nuevos avisos en batch
    if (nuevosAvisos.length > 0) {
      await db.avisos.bulkAdd(nuevosAvisos);
    }

    return nuevosAvisos;
  } catch (error) {
    throw new Error(`Error al generar avisos automáticos: ${error.message}`, { cause: error });
  }
}

/**
 * Crea un aviso personalizado con validaciones.
 * El título no puede estar vacío ni exceder 100 caracteres.
 * La fecha debe ser futura respecto al momento de creación.
 * La descripción es opcional y no puede exceder 200 caracteres.
 * @param {Object} aviso - { titulo, fechaHora, descripcion? }
 * @returns {Promise<string>} id del aviso creado
 */
export async function crearAvisoPersonalizado(aviso) {
  try {
    if (!aviso) {
      throw new Error('Los datos del aviso son requeridos');
    }

    const { titulo, fechaHora, descripcion } = aviso;

    // Validar título
    if (!titulo || titulo.trim().length === 0) {
      throw new Error('El título del aviso es requerido');
    }
    if (titulo.trim().length > LIMITS_NUEVOS.MAX_TITULO_AVISO) {
      throw new Error(`El título no puede exceder ${LIMITS_NUEVOS.MAX_TITULO_AVISO} caracteres`);
    }

    // Validar fecha futura
    if (!fechaHora) {
      throw new Error('La fecha y hora del aviso son requeridas');
    }
    const fechaAviso = new Date(fechaHora);
    const ahora = new Date();
    if (fechaAviso <= ahora) {
      throw new Error('La fecha y hora del aviso debe ser futura');
    }

    // Validar descripción opcional
    if (descripcion !== undefined && descripcion !== null && descripcion.length > LIMITS_NUEVOS.MAX_DESCRIPCION_AVISO) {
      throw new Error(`La descripción no puede exceder ${LIMITS_NUEVOS.MAX_DESCRIPCION_AVISO} caracteres`);
    }

    const nuevoAviso = {
      id: crypto.randomUUID(),
      titulo: titulo.trim(),
      tipo: 'personalizado',
      eventoId: null,
      fechaHora: fechaHora,
      descripcion: descripcion ? descripcion.trim() : null,
      leido: false,
      esPersonalizado: true,
      anticipacionDias: null,
      createdAt: new Date().toISOString()
    };

    await db.avisos.add(nuevoAviso);
    return nuevoAviso.id;
  } catch (error) {
    if (error.message.startsWith('El título') ||
        error.message.startsWith('La fecha') ||
        error.message.startsWith('La descripción') ||
        error.message.startsWith('Los datos')) {
      throw error;
    }
    throw new Error(`Error al crear aviso personalizado: ${error.message}`, { cause: error });
  }
}

/**
 * Cuenta la cantidad de avisos no leídos.
 * @returns {Promise<number>} cantidad de avisos no leídos
 */
export async function contarAvisosNoLeidos() {
  try {
    const count = await db.avisos.where('leido').equals(0).count();
    return count;
  } catch (error) {
    throw new Error(`Error al contar avisos no leídos: ${error.message}`, { cause: error });
  }
}

/**
 * Formatea el badge de avisos no leídos.
 * Si la cantidad es mayor a 99, retorna "99+".
 * @param {number} count - cantidad de avisos no leídos
 * @returns {string|number} badge formateado
 */
export function formatearBadge(count) {
  if (count > LIMITS_NUEVOS.MAX_AVISOS_BADGE) {
    return '99+';
  }
  return count;
}

/**
 * Marca un aviso como leído sin afectar el evento asociado.
 * @param {string} avisoId
 * @returns {Promise<void>}
 */
export async function marcarComoLeido(avisoId) {
  try {
    if (!avisoId) {
      throw new Error('El ID del aviso es requerido');
    }

    const aviso = await db.avisos.get(avisoId);
    if (!aviso) {
      throw new Error('Aviso no encontrado');
    }

    await db.avisos.update(avisoId, { leido: true });
  } catch (error) {
    if (error.message === 'El ID del aviso es requerido' ||
        error.message === 'Aviso no encontrado') {
      throw error;
    }
    throw new Error(`Error al marcar aviso como leído: ${error.message}`, { cause: error });
  }
}

/**
 * Elimina un aviso por ID sin afectar el evento asociado en el calendario.
 * @param {string} avisoId
 * @returns {Promise<void>}
 */
export async function eliminarAviso(avisoId) {
  try {
    if (!avisoId) {
      throw new Error('El ID del aviso es requerido');
    }

    const aviso = await db.avisos.get(avisoId);
    if (!aviso) {
      throw new Error('Aviso no encontrado');
    }

    await db.avisos.delete(avisoId);
  } catch (error) {
    if (error.message === 'El ID del aviso es requerido' ||
        error.message === 'Aviso no encontrado') {
      throw error;
    }
    throw new Error(`Error al eliminar aviso: ${error.message}`, { cause: error });
  }
}

/**
 * Obtiene todos los avisos ordenados por fechaHora de más reciente a más antiguo.
 * @returns {Promise<Array>} todos los avisos ordenados
 */
export async function obtenerAvisos() {
  try {
    const avisos = await db.avisos.toArray();
    return avisos.sort((a, b) => {
      // Ordenar de más reciente a más antiguo
      if (a.fechaHora > b.fechaHora) return -1;
      if (a.fechaHora < b.fechaHora) return 1;
      return 0;
    });
  } catch (error) {
    throw new Error(`Error al obtener avisos: ${error.message}`, { cause: error });
  }
}
