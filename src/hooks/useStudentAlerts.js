import { useState, useEffect, useCallback } from 'react';
import { db } from '../data/db.js';
import { ATTENDANCE_STATUS, DOMAIN_THRESHOLDS } from '../data/constants.js';

/**
 * Hook que detecta alumnos en riesgo cruzando datos de asistencia y calificaciones.
 * Genera alertas proactivas para el profesor.
 *
 * Criterios de detección:
 * - >3 faltas en el mes Y promedio <6
 * - Tendencia descendente en 2+ materias
 * - 100% inasistencia en la última semana (≥3 días)
 *
 * Las alertas revisadas se almacenan en Dexie (tabla alertasRiesgo).
 * Máximo 5 alertas visibles, ordenadas por urgencia.
 *
 * @param {string|null} activeGroupId - ID del grupo activo
 * @returns {{ alerts: Array, loading: boolean, dismissAlert: Function, alertCount: number }}
 */
export function useStudentAlerts(activeGroupId) {
  const [alerts, setAlerts] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;

    async function detectAlerts() {
      if (!activeGroupId) {
        setAlerts([]);
        setLoading(false);
        return;
      }

      try {
        const students = await db.estudiantes
          .where('grupoId').equals(activeGroupId)
          .and(s => s.activo === true)
          .toArray();

        if (students.length === 0) {
          if (!cancelled) { setAlerts([]); setLoading(false); }
          return;
        }

        const now = new Date();
        const currentMonth = now.getMonth();
        const currentYear = now.getFullYear();
        const oneWeekAgo = new Date(now);
        oneWeekAgo.setDate(oneWeekAgo.getDate() - 7);
        const oneWeekAgoStr = oneWeekAgo.toISOString().split('T')[0];

        // Fechas del mes actual
        const monthStart = `${currentYear}-${String(currentMonth + 1).padStart(2, '0')}-01`;
        const monthEnd = `${currentYear}-${String(currentMonth + 1).padStart(2, '0')}-31`;

        // Cargar todas las asistencias del grupo este mes (bulk)
        const studentIds = students.map(s => s.id);
        const allAttendance = await db.asistencias
          .where('estudianteId').anyOf(studentIds)
          .and(a => a.fecha >= monthStart && a.fecha <= monthEnd)
          .toArray();

        // Cargar todas las calificaciones del grupo (bulk)
        const allGrades = await db.calificaciones
          .where('estudianteId').anyOf(studentIds)
          .toArray();

        // Cargar temas del grupo para agrupar por materia
        const topics = await db.temas
          .where('grupoId').equals(activeGroupId)
          .toArray();
        const topicIds = new Set(topics.map(t => t.id));

        // Leer alertas previamente revisadas desde Dexie
        const dismissedRecords = await getDismissedAlertIds(activeGroupId);
        const dismissed = new Set(dismissedRecords);

        const detected = [];

        for (const student of students) {
          const studentAttendance = allAttendance.filter(a => a.estudianteId === student.id);
          const studentGrades = allGrades.filter(g => g.estudianteId === student.id && topicIds.has(g.temaId));

          // Calcular faltas este mes
          const faltasMes = studentAttendance.filter(a => a.estado === ATTENDANCE_STATUS.AUSENTE).length;

          // Calcular promedio general
          const promedio = studentGrades.length > 0
            ? studentGrades.reduce((sum, g) => sum + g.valor, 0) / studentGrades.length
            : null;

          // --- Alerta 1: >3 faltas + promedio <6 ---
          if (faltasMes > 3 && promedio !== null && promedio < DOMAIN_THRESHOLDS.EN_DESARROLLO) {
            const alertId = `riesgo_${student.id}_${currentYear}_${currentMonth}`;
            if (!dismissed.has(alertId)) {
              detected.push({
                id: alertId,
                studentId: student.id,
                studentName: student.nombreCompleto,
                tipo: 'riesgo_academico',
                razon: `${faltasMes} faltas este mes y promedio de ${promedio.toFixed(1)}`,
                sugerencia: 'Hablar con el alumno y contactar a los padres.',
                urgencia: 0, // Más urgente
              });
            }
          }

          // --- Alerta 2: 100% inasistencia última semana (≥3 días registrados) ---
          const lastWeekAttendance = studentAttendance.filter(a => a.fecha >= oneWeekAgoStr);
          if (lastWeekAttendance.length >= 3) {
            const allAbsent = lastWeekAttendance.every(a => a.estado === ATTENDANCE_STATUS.AUSENTE);
            if (allAbsent) {
              const alertId = `ausencia_${student.id}_${oneWeekAgoStr}`;
              if (!dismissed.has(alertId)) {
                detected.push({
                  id: alertId,
                  studentId: student.id,
                  studentName: student.nombreCompleto,
                  tipo: 'ausencia_prolongada',
                  razon: `Sin asistir toda la semana (${lastWeekAttendance.length} días)`,
                  sugerencia: 'Verificar situación familiar y registrar seguimiento.',
                  urgencia: 1,
                });
              }
            }
          }

          // --- Alerta 3: Tendencia descendente en 2+ temas ---
          const descendingTopics = countDescendingTopics(studentGrades, topicIds);
          if (descendingTopics >= 2) {
            const alertId = `tendencia_${student.id}_${currentYear}_${currentMonth}`;
            if (!dismissed.has(alertId)) {
              detected.push({
                id: alertId,
                studentId: student.id,
                studentName: student.nombreCompleto,
                tipo: 'tendencia_baja',
                razon: `Tendencia descendente en ${descendingTopics} materias`,
                sugerencia: 'Revisar si necesita apoyo adicional o tutoría.',
                urgencia: 2,
              });
            }
          }
        }

        // Ordenar por urgencia (menor = más urgente) y limitar a 5
        detected.sort((a, b) => a.urgencia - b.urgencia);
        if (!cancelled) setAlerts(detected.slice(0, 5));
      } catch (err) {
        console.warn('Error al detectar alertas:', err);
        if (!cancelled) setAlerts([]);
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    detectAlerts();
    return () => { cancelled = true; };
  }, [activeGroupId]);

  /**
   * Marca una alerta como revisada (dismiss).
   * Almacena en Dexie para no re-mostrar.
   */
  const dismissAlert = useCallback(async (alertId) => {
    setAlerts(prev => prev.filter(a => a.id !== alertId));

    try {
      await db.alertasRiesgo.add({
        estudianteId: alertId.split('_')[1] || '',
        grupoId: activeGroupId || '',
        tipo: 'revisada',
        fechaDeteccion: new Date().toISOString().split('T')[0],
        revisada: true,
        alertId,
      });
    } catch (err) {
      console.warn('Error al guardar alerta revisada en Dexie:', err);
    }
  }, [activeGroupId]);

  return { alerts, loading, dismissAlert, alertCount: alerts.length };
}

/**
 * Recupera los IDs de alertas marcadas como revisadas desde Dexie.
 * @param {string} grupoId
 * @returns {Promise<string[]>}
 */
async function getDismissedAlertIds(grupoId) {
  try {
    const records = await db.alertasRiesgo
      .where('grupoId').equals(grupoId)
      .and(r => r.revisada === true)
      .toArray();
    return records.map(r => r.alertId).filter(Boolean);
  } catch {
    return [];
  }
}

/**
 * Cuenta cuántos temas tienen tendencia descendente para un alumno.
 * Una tendencia descendente se detecta cuando las últimas 3+ calificaciones
 * de un tema están en orden descendente.
 * @param {Array} studentGrades - Calificaciones del alumno
 * @param {Set} topicIds - IDs de temas válidos del grupo
 * @returns {number} Cantidad de temas con tendencia descendente
 */
function countDescendingTopics(studentGrades, topicIds) {
  // Agrupar calificaciones por tema
  const gradesByTopic = new Map();
  for (const grade of studentGrades) {
    if (!topicIds.has(grade.temaId)) continue;
    if (!gradesByTopic.has(grade.temaId)) {
      gradesByTopic.set(grade.temaId, []);
    }
    gradesByTopic.get(grade.temaId).push(grade);
  }

  let descendingCount = 0;

  for (const [, grades] of gradesByTopic) {
    if (grades.length < 3) continue;

    // Ordenar por fecha de registro (más antiguo primero)
    const sorted = [...grades].sort(
      (a, b) => new Date(a.fechaRegistro) - new Date(b.fechaRegistro)
    );

    // Tomar las últimas 3 calificaciones
    const recent = sorted.slice(-3);

    // Verificar si cada calificación es menor que la anterior (descendente)
    let isDescending = true;
    for (let i = 1; i < recent.length; i++) {
      if (recent[i].valor >= recent[i - 1].valor) {
        isDescending = false;
        break;
      }
    }

    if (isDescending) {
      descendingCount++;
    }
  }

  return descendingCount;
}
