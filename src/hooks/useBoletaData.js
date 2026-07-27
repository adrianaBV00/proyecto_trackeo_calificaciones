import { useState, useCallback } from 'react';
import { db } from '../data/db.js';
import { ATTENDANCE_STATUS, DOMAIN_THRESHOLDS, DOMAIN_LEVELS } from '../data/constants.js';

/**
 * Hook que carga los datos de boleta de un alumno para el trimestre actual.
 * Incluye promedios por tema, porcentaje de asistencia y nivel de dominio.
 * @returns {{ data, loading, error, loadBoleta }}
 */
export function useBoletaData() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  /**
   * Carga los datos de boleta de un estudiante.
   * @param {string} studentId - ID del estudiante
   * @param {string} groupId - ID del grupo
   */
  const loadBoleta = useCallback(async (studentId, groupId) => {
    if (!studentId || !groupId) return;
    setLoading(true);
    setError(null);

    try {
      // Datos del estudiante
      const student = await db.estudiantes.get(studentId);
      if (!student) throw new Error('Estudiante no encontrado');

      // Grupo
      const group = await db.grupos.get(groupId);

      // Temas del grupo
      const topics = await db.temas.where('grupoId').equals(groupId).toArray();

      // Obtener asignaturas configuradas
      const asignaturas = await db.asignaturas.toArray();
      const asignaturaMap = {};
      for (const a of asignaturas) {
        asignaturaMap[a.id] = a.nombre;
      }

      // Calificaciones del estudiante (todas)
      const allGrades = await db.calificaciones
        .where('estudianteId').equals(studentId)
        .toArray();

      // Asistencias del estudiante
      const allAttendance = await db.asistencias
        .where('estudianteId').equals(studentId)
        .toArray();

      // Calcular promedio por tema primero
      const temasConPromedio = [];
      for (const topic of topics) {
        const evaluations = await db.evaluaciones
          .where('temaId').equals(topic.id)
          .toArray();
        const evalIds = evaluations.map(e => e.id);
        const topicGrades = allGrades.filter(g => evalIds.includes(g.evaluacionId));

        temasConPromedio.push({
          id: topic.id,
          nombre: topic.nombre,
          asignaturaId: topic.asignaturaId || null,
          grades: topicGrades,
        });
      }

      // Si hay asignaturas configuradas, agrupar temas por asignatura
      let temaStats = [];

      if (asignaturas.length > 0) {
        // Agrupar por asignaturaId
        const porAsignatura = {};
        const sinAsignatura = [];

        for (const tema of temasConPromedio) {
          if (tema.asignaturaId && asignaturaMap[tema.asignaturaId]) {
            if (!porAsignatura[tema.asignaturaId]) {
              porAsignatura[tema.asignaturaId] = [];
            }
            porAsignatura[tema.asignaturaId].push(...tema.grades);
          } else {
            sinAsignatura.push(tema);
          }
        }

        // Generar stats por asignatura
        for (const [asignaturaId, grades] of Object.entries(porAsignatura)) {
          const promedio = grades.length > 0
            ? Math.round((grades.reduce((sum, g) => sum + g.valor, 0) / grades.length) * 10) / 10
            : null;

          let nivel = null;
          if (promedio !== null) {
            if (promedio >= DOMAIN_THRESHOLDS.DESTACADO) nivel = DOMAIN_LEVELS.DESTACADO;
            else if (promedio >= DOMAIN_THRESHOLDS.EN_DESARROLLO) nivel = DOMAIN_LEVELS.EN_DESARROLLO;
            else nivel = DOMAIN_LEVELS.REQUIERE_APOYO;
          }

          temaStats.push({
            id: asignaturaId,
            nombre: asignaturaMap[asignaturaId],
            promedio,
            nivel,
            evaluaciones: grades.length,
          });
        }

        // Agregar temas sin asignatura (legacy)
        for (const tema of sinAsignatura) {
          const promedio = tema.grades.length > 0
            ? Math.round((tema.grades.reduce((sum, g) => sum + g.valor, 0) / tema.grades.length) * 10) / 10
            : null;

          let nivel = null;
          if (promedio !== null) {
            if (promedio >= DOMAIN_THRESHOLDS.DESTACADO) nivel = DOMAIN_LEVELS.DESTACADO;
            else if (promedio >= DOMAIN_THRESHOLDS.EN_DESARROLLO) nivel = DOMAIN_LEVELS.EN_DESARROLLO;
            else nivel = DOMAIN_LEVELS.REQUIERE_APOYO;
          }

          temaStats.push({
            id: tema.id,
            nombre: tema.nombre,
            promedio,
            nivel,
            evaluaciones: tema.grades.length,
          });
        }
      } else {
        // Sin asignaturas configuradas: usar temas directamente (comportamiento legacy)
        for (const tema of temasConPromedio) {
          const promedio = tema.grades.length > 0
            ? Math.round((tema.grades.reduce((sum, g) => sum + g.valor, 0) / tema.grades.length) * 10) / 10
            : null;

          let nivel = null;
          if (promedio !== null) {
            if (promedio >= DOMAIN_THRESHOLDS.DESTACADO) nivel = DOMAIN_LEVELS.DESTACADO;
            else if (promedio >= DOMAIN_THRESHOLDS.EN_DESARROLLO) nivel = DOMAIN_LEVELS.EN_DESARROLLO;
            else nivel = DOMAIN_LEVELS.REQUIERE_APOYO;
          }

          temaStats.push({
            id: tema.id,
            nombre: tema.nombre,
            promedio,
            nivel,
            evaluaciones: tema.grades.length,
          });
        }
      }

      // Calcular asistencia
      const totalDays = allAttendance.length;
      const diasPresente = allAttendance.filter(a => a.estado === ATTENDANCE_STATUS.PRESENTE).length;
      const asistenciaPorcentaje = totalDays > 0 ? Math.round((diasPresente / totalDays) * 100) : 0;

      // Promedio general
      const promediosValidos = temaStats.filter(t => t.promedio !== null);
      const promedioGeneral = promediosValidos.length > 0
        ? Math.round((promediosValidos.reduce((sum, t) => sum + t.promedio, 0) / promediosValidos.length) * 10) / 10
        : null;

      setData({
        student: {
          id: student.id,
          nombre: student.nombreCompleto,
          numeroDeLista: student.numeroDeLista,
        },
        group: {
          nombre: group?.nombre || '',
          grado: group?.grado || '',
        },
        temas: temaStats,
        asistencia: asistenciaPorcentaje,
        promedioGeneral,
        totalEvaluaciones: allGrades.length,
      });
    } catch (err) {
      setError(err.message || 'Error al cargar la boleta');
      setData(null);
    } finally {
      setLoading(false);
    }
  }, []);

  return { data, loading, error, loadBoleta };
}
