import { db } from '../data/db.js';
import { ATTENDANCE_STATUS } from '../data/constants.js';

/**
 * Servicio de análisis de correlación asistencia-calificaciones.
 * Analiza la relación entre el porcentaje de asistencia y el promedio
 * de calificaciones de los estudiantes de un grupo en un periodo.
 */

/**
 * Calcula la correlación entre asistencia y calificaciones de un grupo.
 * Función pura que recibe datos pre-procesados.
 *
 * Lógica:
 * - Si el array está vacío → sin datos de asistencia
 * - Si todos tienen asistencia ≥ umbral → no hay alerta
 * - Si hay estudiantes bajo el umbral → calcula diferencia de promedios
 *
 * @param {Array<{estudianteId: string, porcentajeAsistencia: number, promedioCalif: number}>} datos
 * @param {number} umbralAsistencia - Porcentaje mínimo (default 80)
 * @returns {{
 *   hayAlerta: boolean,
 *   diferencia: number|null,
 *   mensaje: string,
 *   estudiantesEnRiesgo: number,
 *   totalEstudiantes: number
 * }}
 */
export function calcularCorrelacion(datos, umbralAsistencia = 80) {
  // Sin datos de asistencia
  if (!datos || datos.length === 0) {
    return {
      hayAlerta: false,
      diferencia: null,
      mensaje: 'Sin datos de asistencia para calcular correlación',
      estudiantesEnRiesgo: 0,
      totalEstudiantes: 0
    };
  }

  const totalEstudiantes = datos.length;

  // Separar estudiantes por umbral de asistencia
  const bajoUmbral = datos.filter(d => d.porcentajeAsistencia < umbralAsistencia);
  const sobreUmbral = datos.filter(d => d.porcentajeAsistencia >= umbralAsistencia);

  const estudiantesEnRiesgo = bajoUmbral.length;

  // Todos los alumnos tienen asistencia adecuada
  if (estudiantesEnRiesgo === 0) {
    return {
      hayAlerta: false,
      diferencia: null,
      mensaje: 'Todos los alumnos mantienen asistencia adecuada (≥80%)',
      estudiantesEnRiesgo: 0,
      totalEstudiantes
    };
  }

  // Calcular promedios de calificaciones de cada grupo
  const promedioBajo = bajoUmbral.reduce((sum, d) => sum + d.promedioCalif, 0) / bajoUmbral.length;

  // Si no hay estudiantes sobre el umbral, la diferencia es null
  if (sobreUmbral.length === 0) {
    const diferencia = null;
    return {
      hayAlerta: true,
      diferencia,
      mensaje: `Los alumnos con asistencia <${umbralAsistencia}% tienen promedio ${promedioBajo.toFixed(1)} (no hay alumnos con asistencia ≥${umbralAsistencia}% para comparar)`,
      estudiantesEnRiesgo,
      totalEstudiantes
    };
  }

  const promedioSobre = sobreUmbral.reduce((sum, d) => sum + d.promedioCalif, 0) / sobreUmbral.length;

  // diferencia = promedio del grupo con ≥80% MINUS promedio del grupo con <80%
  const diferencia = Math.round((promedioSobre - promedioBajo) * 10) / 10;

  return {
    hayAlerta: true,
    diferencia,
    mensaje: `Los alumnos con asistencia <${umbralAsistencia}% tienen promedio ${diferencia} puntos menor que el resto`,
    estudiantesEnRiesgo,
    totalEstudiantes
  };
}

/**
 * Obtiene datos de correlación para un grupo y periodo desde la DB.
 * Consulta asistencias y calificaciones del periodo, calcula porcentajes
 * de asistencia y promedios por estudiante, luego delega a calcularCorrelacion.
 *
 * @param {string} grupoId
 * @param {string} periodoId
 * @returns {Promise<Object>} Resultado de calcularCorrelacion
 */
export async function getCorrelacionGrupo(grupoId, periodoId) {
  // 1. Obtener estudiantes activos del grupo
  const estudiantes = await db.estudiantes
    .where('grupoId')
    .equals(grupoId)
    .and(s => s.activo === true)
    .toArray();

  if (estudiantes.length === 0) {
    return calcularCorrelacion([]);
  }

  // 2. Obtener el periodo para conocer el rango de fechas
  const periodo = await db.periodosGlobales.get(Number(periodoId) || periodoId);

  let fechaInicio = null;
  let fechaFin = null;

  if (periodo && periodo.fechaInicio && periodo.fechaFin) {
    fechaInicio = periodo.fechaInicio;
    fechaFin = periodo.fechaFin;
  }

  // 3. Obtener registros de asistencia del grupo en el periodo
  let asistencias;
  if (fechaInicio && fechaFin) {
    asistencias = await db.asistencias
      .where('[grupoId+fecha]')
      .between(
        [grupoId, fechaInicio],
        [grupoId, fechaFin],
        true,
        true
      )
      .toArray();
  } else {
    // Sin rango de fechas, obtener todas las asistencias del grupo
    asistencias = await db.asistencias
      .where('grupoId')
      .equals(grupoId)
      .toArray();
  }

  // Si no hay registros de asistencia, retornar sin datos
  if (asistencias.length === 0) {
    return calcularCorrelacion([]);
  }

  // 4. Calcular porcentaje de asistencia por estudiante
  const estudianteIds = new Set(estudiantes.map(e => e.id));
  const asistenciaPorEstudiante = {};

  for (const registro of asistencias) {
    if (!estudianteIds.has(registro.estudianteId)) continue;

    if (!asistenciaPorEstudiante[registro.estudianteId]) {
      asistenciaPorEstudiante[registro.estudianteId] = { presentes: 0, total: 0 };
    }
    asistenciaPorEstudiante[registro.estudianteId].total++;
    if (registro.estado === ATTENDANCE_STATUS.PRESENTE) {
      asistenciaPorEstudiante[registro.estudianteId].presentes++;
    }
  }

  // 5. Obtener evaluaciones del periodo para filtrar calificaciones
  const temas = await db.temas
    .where('grupoId')
    .equals(grupoId)
    .toArray();

  const temaIds = temas.map(t => t.id);

  let evaluaciones = [];
  for (const temaId of temaIds) {
    const evals = await db.evaluaciones
      .where('temaId')
      .equals(temaId)
      .toArray();
    evaluaciones.push(...evals);
  }

  // Filtrar evaluaciones por periodo
  if (periodoId) {
    evaluaciones = evaluaciones.filter(e => e.periodoId === periodoId || e.periodoId === String(periodoId));
  }

  const evaluacionIds = new Set(evaluaciones.map(e => e.id));

  // 6. Obtener calificaciones de los estudiantes en las evaluaciones del periodo
  const todasCalificaciones = await db.calificaciones
    .where('estudianteId')
    .anyOf([...estudianteIds])
    .toArray();

  const calificacionesFiltradas = todasCalificaciones.filter(
    c => evaluacionIds.has(c.evaluacionId)
  );

  // 7. Calcular promedio de calificaciones por estudiante
  const califPorEstudiante = {};
  for (const calif of calificacionesFiltradas) {
    if (!califPorEstudiante[calif.estudianteId]) {
      califPorEstudiante[calif.estudianteId] = [];
    }
    califPorEstudiante[calif.estudianteId].push(calif.valor);
  }

  // 8. Construir datos para la función pura
  const datos = [];
  for (const estudiante of estudiantes) {
    const asistencia = asistenciaPorEstudiante[estudiante.id];
    const calificaciones = califPorEstudiante[estudiante.id];

    // Solo incluir estudiantes que tienen tanto asistencia como calificaciones
    if (asistencia && asistencia.total > 0 && calificaciones && calificaciones.length > 0) {
      const porcentajeAsistencia = Math.round((asistencia.presentes / asistencia.total) * 100);
      const promedioCalif = calificaciones.reduce((sum, v) => sum + v, 0) / calificaciones.length;

      datos.push({
        estudianteId: estudiante.id,
        porcentajeAsistencia,
        promedioCalif: Math.round(promedioCalif * 10) / 10
      });
    }
  }

  return calcularCorrelacion(datos);
}
