import { db } from '../data/db.js';
import { EVENT_TYPES, SYNC_STATUS, LIMITS } from '../data/constants.js';

/**
 * Servicio para gestión de eventos del calendario.
 */

const VALID_EVENT_TYPES = Object.values(EVENT_TYPES);

/**
 * Valida los datos de un evento de calendario.
 * @param {{ nombre: string, tipo: string, fecha: string }} data
 */
function validateEventData({ nombre, tipo, fecha }) {
  if (!nombre || nombre.trim().length === 0) {
    throw new Error('El nombre del evento es requerido');
  }
  if (nombre.trim().length > LIMITS.MAX_EVENT_NAME_LENGTH) {
    throw new Error(`El nombre del evento no puede exceder ${LIMITS.MAX_EVENT_NAME_LENGTH} caracteres`);
  }
  if (!tipo) {
    throw new Error('El tipo de evento es requerido');
  }
  if (!VALID_EVENT_TYPES.includes(tipo)) {
    throw new Error(`Tipo de evento inválido. Debe ser: ${VALID_EVENT_TYPES.join(', ')}`);
  }
  if (!fecha) {
    throw new Error('La fecha del evento es requerida');
  }
  // Validar formato YYYY-MM-DD
  if (!/^\d{4}-\d{2}-\d{2}$/.test(fecha)) {
    throw new Error('La fecha debe tener formato YYYY-MM-DD');
  }
}

/**
 * Valida el formato de hora (HH:mm) si se proporciona.
 * @param {string|null} hora
 */
function validateHora(hora) {
  if (hora !== null && hora !== undefined && hora !== '') {
    if (!/^\d{2}:\d{2}$/.test(hora)) {
      throw new Error('La hora debe tener formato HH:mm');
    }
    const [hours, minutes] = hora.split(':').map(Number);
    if (hours < 0 || hours > 23 || minutes < 0 || minutes > 59) {
      throw new Error('La hora debe estar en un rango válido (00:00 - 23:59)');
    }
  }
}

/**
 * Crea un evento en el calendario.
 * @param {{ grupoId: string, temaId?: string, evaluacionId?: string, nombre: string, tipo: string, fecha: string, fechaFin?: string, hora?: string, descripcion?: string }} data
 * @returns {Promise<string>} ID del evento creado
 */
export async function createEvent({ grupoId, temaId, evaluacionId, nombre, tipo, fecha, fechaFin, hora, descripcion }) {
  if (!grupoId) {
    throw new Error('El grupo es requerido');
  }

  validateEventData({ nombre, tipo, fecha });
  validateHora(hora);

  // Validar fechaFin si se proporciona
  if (fechaFin) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(fechaFin)) {
      throw new Error('La fecha fin debe tener formato YYYY-MM-DD');
    }
    if (fechaFin < fecha) {
      throw new Error('La fecha fin no puede ser anterior a la fecha de inicio');
    }
  }

  const now = new Date().toISOString();
  const event = {
    id: crypto.randomUUID(),
    grupoId,
    temaId: temaId || null,
    evaluacionId: evaluacionId || null,
    nombre: nombre.trim(),
    tipo,
    fecha,
    fechaFin: fechaFin || null,
    hora: hora || null,
    descripcion: descripcion || null,
    createdAt: now,
    updatedAt: now,
    syncStatus: SYNC_STATUS.PENDING
  };

  await db.eventosCalendario.add(event);
  return event.id;
}

/**
 * Actualiza un evento existente del calendario.
 * @param {string} id - ID del evento
 * @param {{ nombre?: string, tipo?: string, fecha?: string, fechaFin?: string, hora?: string, descripcion?: string, temaId?: string }} data
 */
export async function updateEvent(id, { nombre, tipo, fecha, fechaFin, hora, descripcion, temaId }) {
  if (!id) {
    throw new Error('El ID del evento es requerido');
  }

  const existing = await db.eventosCalendario.get(id);
  if (!existing) {
    throw new Error('Evento no encontrado');
  }

  const updates = {};

  if (nombre !== undefined) {
    if (!nombre || nombre.trim().length === 0) {
      throw new Error('El nombre del evento es requerido');
    }
    if (nombre.trim().length > LIMITS.MAX_EVENT_NAME_LENGTH) {
      throw new Error(`El nombre del evento no puede exceder ${LIMITS.MAX_EVENT_NAME_LENGTH} caracteres`);
    }
    updates.nombre = nombre.trim();
  }

  if (tipo !== undefined) {
    if (!VALID_EVENT_TYPES.includes(tipo)) {
      throw new Error(`Tipo de evento inválido. Debe ser: ${VALID_EVENT_TYPES.join(', ')}`);
    }
    updates.tipo = tipo;
  }

  if (fecha !== undefined) {
    if (!fecha) {
      throw new Error('La fecha del evento es requerida');
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(fecha)) {
      throw new Error('La fecha debe tener formato YYYY-MM-DD');
    }
    updates.fecha = fecha;
  }

  if (hora !== undefined) {
    validateHora(hora);
    updates.hora = hora || null;
  }

  if (descripcion !== undefined) {
    updates.descripcion = descripcion || null;
  }

  if (temaId !== undefined) {
    updates.temaId = temaId || null;
  }

  if (fechaFin !== undefined) {
    if (fechaFin && !/^\d{4}-\d{2}-\d{2}$/.test(fechaFin)) {
      throw new Error('La fecha fin debe tener formato YYYY-MM-DD');
    }
    const effectiveStart = updates.fecha || existing.fecha;
    if (fechaFin && fechaFin < effectiveStart) {
      throw new Error('La fecha fin no puede ser anterior a la fecha de inicio');
    }
    updates.fechaFin = fechaFin || null;
  }

  updates.updatedAt = new Date().toISOString();
  updates.syncStatus = SYNC_STATUS.PENDING;

  await db.eventosCalendario.update(id, updates);
}

/**
 * Elimina un evento del calendario.
 * @param {string} id - ID del evento
 */
export async function deleteEvent(id) {
  if (!id) {
    throw new Error('El ID del evento es requerido');
  }

  const existing = await db.eventosCalendario.get(id);
  if (!existing) {
    throw new Error('Evento no encontrado');
  }

  await db.eventosCalendario.delete(id);
}

/**
 * Obtiene los eventos de un grupo para un mes específico.
 * Filtra por el prefijo de año-mes en el campo fecha.
 * @param {string} groupId
 * @param {number} year
 * @param {number} month - Mes (1-12)
 * @returns {Promise<Array>} Eventos del mes ordenados por fecha
 */
export async function getEventsByMonth(groupId, year, month) {
  if (!groupId) {
    throw new Error('El grupo es requerido');
  }
  if (!year || !month) {
    throw new Error('El año y mes son requeridos');
  }
  if (month < 1 || month > 12) {
    throw new Error('El mes debe estar entre 1 y 12');
  }

  const monthStr = String(month).padStart(2, '0');
  const startDate = `${year}-${monthStr}-01`;
  const endDate = `${year}-${monthStr}-31`;

  const events = await db.eventosCalendario
    .where('[grupoId+fecha]')
    .between(
      [groupId, startDate],
      [groupId, endDate],
      true,
      true
    )
    .toArray();

  // También incluir eventos globales (periodos de ciclo escolar, etc.)
  const globalEvents = await db.eventosCalendario
    .where('fecha')
    .between(startDate, endDate, true, true)
    .and(e => e.grupoId === null || e.grupoId === undefined)
    .toArray();

  return [...events, ...globalEvents].sort((a, b) => a.fecha.localeCompare(b.fecha));
}

/**
 * Obtiene los eventos de un grupo para una semana (7 días a partir de startDate).
 * @param {string} groupId
 * @param {string} startDate - Fecha de inicio en formato YYYY-MM-DD
 * @returns {Promise<Array>} Eventos de la semana ordenados por fecha
 */
export async function getEventsByWeek(groupId, startDate) {
  if (!groupId) {
    throw new Error('El grupo es requerido');
  }
  if (!startDate) {
    throw new Error('La fecha de inicio es requerida');
  }

  // Calcular la fecha final (6 días después del inicio = 7 días total)
  const start = new Date(startDate);
  const end = new Date(start);
  end.setDate(end.getDate() + 6);

  const endDate = end.toISOString().split('T')[0];

  const events = await db.eventosCalendario
    .where('[grupoId+fecha]')
    .between(
      [groupId, startDate],
      [groupId, endDate],
      true,
      true
    )
    .toArray();

  // También incluir eventos globales (periodos de ciclo escolar, etc.)
  const globalEvents = await db.eventosCalendario
    .where('fecha')
    .between(startDate, endDate, true, true)
    .and(e => e.grupoId === null || e.grupoId === undefined)
    .toArray();

  return [...events, ...globalEvents].sort((a, b) => a.fecha.localeCompare(b.fecha));
}

/**
 * Obtiene los eventos de un grupo para una fecha específica.
 * @param {string} groupId
 * @param {string} date - Fecha en formato YYYY-MM-DD
 * @returns {Promise<Array>} Eventos del día
 */
export async function getEventsByDate(groupId, date) {
  if (!groupId) {
    throw new Error('El grupo es requerido');
  }
  if (!date) {
    throw new Error('La fecha es requerida');
  }

  const events = await db.eventosCalendario
    .where('[grupoId+fecha]')
    .equals([groupId, date])
    .toArray();

  // También incluir eventos globales (periodos de ciclo escolar, etc.)
  const globalEvents = await db.eventosCalendario
    .where('fecha')
    .equals(date)
    .and(e => e.grupoId === null || e.grupoId === undefined)
    .toArray();

  return [...events, ...globalEvents];
}

/**
 * Crea automáticamente un evento en el calendario cuando se crea una evaluación con fecha.
 * Vincula el evento a la evaluación y al tema correspondiente.
 * @param {{ id: string, nombre: string, fecha: string }} evaluacion - Datos de la evaluación creada
 * @param {string} grupoId - ID del grupo
 * @param {string} temaId - ID del tema asociado
 * @returns {Promise<string>} ID del evento creado
 */
export async function createEventFromEvaluation(evaluacion, grupoId, temaId) {
  if (!evaluacion) {
    throw new Error('Los datos de la evaluación son requeridos');
  }
  if (!evaluacion.id) {
    throw new Error('El ID de la evaluación es requerido');
  }
  if (!evaluacion.nombre) {
    throw new Error('El nombre de la evaluación es requerido');
  }
  if (!evaluacion.fecha) {
    throw new Error('La fecha de la evaluación es requerida');
  }
  if (!grupoId) {
    throw new Error('El grupo es requerido');
  }
  if (!temaId) {
    throw new Error('El tema es requerido');
  }

  return await createEvent({
    grupoId,
    temaId,
    evaluacionId: evaluacion.id,
    nombre: evaluacion.nombre,
    tipo: EVENT_TYPES.EVALUACION,
    fecha: evaluacion.fecha,
    hora: null,
    descripcion: null
  });
}


/**
 * Obtiene el ciclo escolar (periodo de clases) de un grupo.
 * @param {string} groupId
 * @returns {Promise<{fechaInicio: string, fechaFin: string}|null>}
 */
export async function getSchoolPeriod(groupId) {
  if (!groupId) return null;
  const period = await db.cicloEscolar.where('grupoId').equals(groupId).first();
  return period || null;
}

/**
 * Establece o actualiza el ciclo escolar de un grupo.
 * @param {string} groupId
 * @param {string} fechaInicio - YYYY-MM-DD
 * @param {string} fechaFin - YYYY-MM-DD
 */
export async function setSchoolPeriod(groupId, fechaInicio, fechaFin) {
  if (!groupId) throw new Error('El grupo es requerido');
  if (!fechaInicio || !fechaFin) throw new Error('Las fechas de inicio y fin son requeridas');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(fechaInicio) || !/^\d{4}-\d{2}-\d{2}$/.test(fechaFin)) {
    throw new Error('Las fechas deben tener formato YYYY-MM-DD');
  }
  if (fechaFin <= fechaInicio) {
    throw new Error('La fecha de fin debe ser posterior a la fecha de inicio');
  }

  const existing = await db.cicloEscolar.where('grupoId').equals(groupId).first();
  if (existing) {
    await db.cicloEscolar.update(existing.id, { fechaInicio, fechaFin });
  } else {
    await db.cicloEscolar.add({
      id: crypto.randomUUID(),
      grupoId: groupId,
      fechaInicio,
      fechaFin,
    });
  }
}

/**
 * Verifica si una fecha está dentro del periodo de clases del grupo.
 * @param {string} groupId
 * @param {string} date - YYYY-MM-DD
 * @returns {Promise<{inPeriod: boolean, message?: string}>}
 */
export async function isDateInSchoolPeriod(groupId, date) {
  const period = await getSchoolPeriod(groupId);
  if (!period) return { inPeriod: true }; // Sin periodo configurado, permitir todo
  if (date < period.fechaInicio) {
    return { inPeriod: false, message: `Fuera del periodo escolar (inicia ${period.fechaInicio})` };
  }
  if (date > period.fechaFin) {
    return { inPeriod: false, message: `Fuera del periodo escolar (termina ${period.fechaFin})` };
  }
  return { inPeriod: true };
}


/**
 * Limpia eventos huérfanos del calendario.
 * Un evento es huérfano si tiene evaluacionId pero la evaluación ya no existe en db.evaluaciones.
 * @returns {Promise<number>} Cantidad de eventos eliminados
 */
export async function cleanupOrphanedEvents() {
  const allEvents = await db.eventosCalendario.toArray();
  let removed = 0;

  for (const event of allEvents) {
    if (event.evaluacionId) {
      const evalExists = await db.evaluaciones.get(event.evaluacionId);
      if (!evalExists) {
        await db.eventosCalendario.delete(event.id);
        removed++;
      }
    }
  }

  return removed;
}
