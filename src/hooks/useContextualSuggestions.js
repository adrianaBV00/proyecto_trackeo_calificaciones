import { useState, useEffect } from 'react';
import { db } from '../data/db.js';

/**
 * Hook que genera sugerencias contextuales según la hora del día y estado actual.
 * Determina qué acciones son más probables para el profesor en este momento.
 * @param {string|null} activeGroupId - ID del grupo activo
 * @returns {{ suggestions: Array, loading: boolean }}
 */
export function useContextualSuggestions(activeGroupId) {
  const [suggestions, setSuggestions] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;

    async function compute() {
      if (!activeGroupId) {
        setSuggestions([]);
        setLoading(false);
        return;
      }

      try {
        const now = new Date();
        const hour = now.getHours();
        const today = now.toISOString().split('T')[0];
        const result = [];

        // Verificar si ya pasó lista hoy
        const attendanceToday = await db.asistencias
          .where('[grupoId+fecha]')
          .equals([activeGroupId, today])
          .count();

        const hasTakenAttendance = attendanceToday > 0;

        // Contar evaluaciones pendientes por calificar
        const topics = await db.temas.where('grupoId').equals(activeGroupId).toArray();
        const students = await db.estudiantes
          .where('grupoId').equals(activeGroupId)
          .and(s => s.activo === true)
          .count();

        let pendingCount = 0;
        if (topics.length > 0 && students > 0) {
          const evaluations = await db.evaluaciones.toArray();
          const topicIds = topics.map(t => t.id);
          const groupEvals = evaluations.filter(e => topicIds.includes(e.temaId));

          for (const ev of groupEvals) {
            const graded = await db.calificaciones
              .where('evaluacionId').equals(ev.id).count();
            if (graded < students) pendingCount++;
          }
        }

        // Lógica por hora del día (REQ-5)
        if (hour >= 7 && hour < 9) {
          // 7:00-9:00am → "Pasar lista" + "Ver avisos"
          if (!hasTakenAttendance) {
            result.push({ id: 'attendance', label: 'Pasar lista', path: '/asistencia?tab=express', icon: 'CalendarCheck', priority: 1 });
          }
          result.push({ id: 'avisos', label: 'Ver avisos', path: '/avisos', icon: 'Bell', priority: 2 });
        } else if (hour >= 9 && hour < 13) {
          // 9:00am-1:00pm → "Registrar calificación" + "Conducta"
          result.push({ id: 'grades', label: 'Registrar calificación', path: '/calificaciones', icon: 'PencilSimple', priority: 1 });
          result.push({ id: 'conducta', label: 'Conducta', path: '/conducta', icon: 'Smiley', priority: 2 });
        } else if (hour >= 13 && hour < 17) {
          // 1:00-5:00pm → "Ver pendientes" + "Planear mañana"
          if (pendingCount > 0) {
            result.push({ id: 'pending', label: `${pendingCount} pendientes`, path: '/calificaciones', icon: 'Warning', priority: 1 });
          }
          result.push({ id: 'planning', label: 'Planear mañana', path: '/planeacion', icon: 'CalendarBlank', priority: 2 });
        } else {
          // Fuera de horario: sugerencias generales
          if (pendingCount > 0) {
            result.push({ id: 'pending', label: `${pendingCount} pendientes`, path: '/calificaciones', icon: 'Warning', priority: 1 });
          }
          result.push({ id: 'analysis', label: 'Ver análisis', path: '/analisis', icon: 'ChartBar', priority: 2 });
        }

        // REQ-5: Si no se ha pasado lista hoy, siempre incluir (independiente de la hora)
        if (!hasTakenAttendance && !result.find(r => r.id === 'attendance')) {
          result.unshift({ id: 'attendance', label: 'Pase de lista pendiente', path: '/asistencia?tab=express', icon: 'CalendarCheck', priority: 0 });
        }

        // REQ-5: Si hay evaluaciones pendientes, incluir indicador
        if (pendingCount > 0 && !result.find(r => r.id === 'pending')) {
          result.push({ id: 'pending', label: `${pendingCount} evaluaciones pendientes`, path: '/calificaciones', icon: 'Warning', priority: 3 });
        }

        if (!cancelled) setSuggestions(result.slice(0, 3));
      } catch (err) {
        console.warn('Error en sugerencias contextuales:', err);
        if (!cancelled) setSuggestions([]);
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    compute();
    return () => { cancelled = true; };
  }, [activeGroupId]);

  return { suggestions, loading };
}
