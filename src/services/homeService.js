import { db } from '../data/db.js';

/**
 * Servicio auxiliar para el Panel de Inicio (HomeScreen).
 * Proporciona funciones de cálculo de bimestre, progreso del ciclo,
 * pendientes por calificar y próximos eventos.
 */

/**
 * Determina el bimestre activo según el mes dentro del ciclo escolar.
 * Ciclo: agosto-julio. Bimestres: 1(ago-sep), 2(oct-nov), 3(dic-ene), 4(feb-mar), 5(abr-jul)
 * @returns {number} 1-5
 */
export function getBimestreActivo() {
  const month = new Date().getMonth() + 1;
  if (month >= 8 && month <= 9) return 1;
  if (month >= 10 && month <= 11) return 2;
  if (month === 12 || month === 1) return 3;
  if (month >= 2 && month <= 3) return 4;
  return 5; // abril a julio
}

/**
 * Calcula el porcentaje del ciclo escolar transcurrido.
 * El ciclo va de agosto a julio (12 meses).
 * Agosto = ~8%, Septiembre = ~17%, ..., Julio = 100%.
 * @returns {number} 0-100
 */
export function getProgresoCiclo() {
  const month = new Date().getMonth() + 1;
  const mesesCiclo = [8, 9, 10, 11, 12, 1, 2, 3, 4, 5, 6, 7];
  const index = mesesCiclo.indexOf(month);
  if (index === -1) return 100;
  return Math.round(((index + 1) / 12) * 100);
}

/**
 * Obtiene las evaluaciones pendientes por calificar para un grupo.
 * Retorna máximo 8 evaluaciones ordenadas por fecha ascendente.
 * Para cada evaluación, calcula cuántos alumnos faltan por calificar.
 * @param {string} grupoId - ID del grupo
 * @returns {Promise<Array<{ evaluacionId: string, nombreEvaluacion: string, temaId: string, nombreTema: string, pendientes: number, total: number }>>}
 */
export async function getPendientesPorCalificar(grupoId) {
  if (!grupoId) {
    throw new Error('El ID del grupo es requerido');
  }

  // 1. Obtener estudiantes activos del grupo
  const estudiantes = await db.estudiantes
    .where('grupoId')
    .equals(grupoId)
    .toArray();

  const estudiantesActivos = estudiantes.filter(e => e.activo !== false);
  const totalAlumnos = estudiantesActivos.length;

  if (totalAlumnos === 0) {
    return [];
  }

  // 2. Obtener temas del grupo
  const temas = await db.temas
    .where('grupoId')
    .equals(grupoId)
    .toArray();

  if (temas.length === 0) {
    return [];
  }

  const temasMap = new Map(temas.map(t => [t.id, t.nombre]));
  const temaIds = temas.map(t => t.id);

  // 3. Obtener evaluaciones de los temas del grupo
  const evaluaciones = await db.evaluaciones
    .where('temaId')
    .anyOf(temaIds)
    .toArray();

  if (evaluaciones.length === 0) {
    return [];
  }

  // 4. Para cada evaluación, contar cuántos alumnos tienen calificación
  const pendientes = [];

  for (const evaluacion of evaluaciones) {
    const calificaciones = await db.calificaciones
      .where('evaluacionId')
      .equals(evaluacion.id)
      .toArray();

    // Contar alumnos únicos calificados (que pertenecen al grupo)
    const estudianteIdsGrupo = new Set(estudiantesActivos.map(e => e.id));
    const calificados = new Set(
      calificaciones
        .filter(c => estudianteIdsGrupo.has(c.estudianteId))
        .map(c => c.estudianteId)
    );

    const numPendientes = totalAlumnos - calificados.size;

    if (numPendientes > 0) {
      pendientes.push({
        evaluacionId: evaluacion.id,
        nombreEvaluacion: evaluacion.nombre,
        temaId: evaluacion.temaId,
        nombreTema: temasMap.get(evaluacion.temaId) || '',
        pendientes: numPendientes,
        total: totalAlumnos,
        fecha: evaluacion.fecha || ''
      });
    }
  }

  // 5. Ordenar por fecha ascendente y limitar a 8
  pendientes.sort((a, b) => a.fecha.localeCompare(b.fecha));

  return pendientes.slice(0, 8).map(item => ({
    evaluacionId: item.evaluacionId,
    nombreEvaluacion: item.nombreEvaluacion,
    temaId: item.temaId,
    nombreTema: item.nombreTema,
    pendientes: item.pendientes,
    total: item.total
  }));
}

/**
 * Obtiene los próximos eventos para un grupo dentro de los siguientes 7 días.
 * Retorna máximo 5 eventos ordenados por fecha ascendente.
 * @param {string} grupoId - ID del grupo
 * @returns {Promise<Array<{ id: string, nombre: string, fecha: string, tipo: string }>>}
 */
export async function getProximosEventos(grupoId) {
  if (!grupoId) {
    throw new Error('El ID del grupo es requerido');
  }

  const hoy = new Date();
  const hoyStr = hoy.toISOString().split('T')[0];

  const fin = new Date(hoy);
  fin.setDate(fin.getDate() + 7);
  const finStr = fin.toISOString().split('T')[0];

  // Obtener eventos del grupo dentro del rango de fechas
  const eventos = await db.eventosCalendario
    .where('[grupoId+fecha]')
    .between(
      [grupoId, hoyStr],
      [grupoId, finStr],
      true,
      true
    )
    .toArray();

  // Ordenar por fecha ascendente y limitar a 5
  eventos.sort((a, b) => a.fecha.localeCompare(b.fecha));

  return eventos.slice(0, 5).map(evento => ({
    id: evento.id,
    nombre: evento.nombre,
    fecha: evento.fecha,
    tipo: evento.tipo
  }));
}
