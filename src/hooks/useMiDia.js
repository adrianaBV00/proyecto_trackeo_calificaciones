import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../data/db.js';

/**
 * Hook que consolida toda la información relevante del día actual del profesor.
 * Combina: pase de lista, eventos del calendario, evaluaciones pendientes.
 * Usa useLiveQuery para actualización reactiva cuando cambian los datos.
 * @param {string|null} activeGroupId - ID del grupo activo
 * @returns {{ items: Array, pendientes: Array, loading: boolean }}
 */
export function useMiDia(activeGroupId) {
  const today = new Date().toISOString().split('T')[0];

  const result = useLiveQuery(
    async () => {
      if (!activeGroupId) {
        return { items: [], pendientes: [] };
      }

      const timelineItems = [];
      const pendingItems = [];

      // 1. Estado del pase de lista
      const attendanceCount = await db.asistencias
        .where('[grupoId+fecha]')
        .equals([activeGroupId, today])
        .count();

      const students = await db.estudiantes
        .where('grupoId').equals(activeGroupId)
        .and(s => s.activo === true)
        .count();

      const attendanceComplete = attendanceCount >= students && students > 0;

      timelineItems.push({
        id: 'attendance',
        hora: '08:00',
        titulo: 'Pase de lista',
        descripcion: attendanceComplete
          ? `${attendanceCount} alumnos registrados`
          : `${attendanceCount}/${students} registrados`,
        estado: attendanceComplete ? 'completado' : (attendanceCount > 0 ? 'parcial' : 'pendiente'),
        path: '/asistencia?tab=express',
      });

      // 2. Eventos del calendario de hoy
      const events = await db.eventosCalendario
        .where('[grupoId+fecha]')
        .equals([activeGroupId, today])
        .toArray();

      for (const event of events) {
        timelineItems.push({
          id: `event_${event.id}`,
          hora: event.hora || '09:00',
          titulo: event.nombre,
          descripcion: event.tipo ? event.tipo.charAt(0).toUpperCase() + event.tipo.slice(1) : 'Evento',
          estado: 'evento',
          path: '/calendario',
        });
      }

      // 3. Evaluaciones programadas y pendientes por calificar
      const topics = await db.temas.where('grupoId').equals(activeGroupId).toArray();
      if (topics.length > 0 && students > 0) {
        const topicIds = topics.map(t => t.id);
        const evaluations = await db.evaluaciones.toArray();
        const groupEvals = evaluations.filter(e => topicIds.includes(e.temaId));

        for (const ev of groupEvals) {
          const gradedCount = await db.calificaciones
            .where('evaluacionId').equals(ev.id)
            .count();

          if (gradedCount < students) {
            const topic = topics.find(t => t.id === ev.temaId);
            pendingItems.push({
              id: `pending_${ev.id}`,
              titulo: ev.nombre,
              descripcion: `${topic?.nombre || 'Tema'} — ${gradedCount}/${students} calificados`,
              pendientes: students - gradedCount,
              path: '/calificaciones',
            });
          }

          // Si la evaluación es de hoy, agregarla al timeline
          if (ev.fecha === today) {
            const topic = topics.find(t => t.id === ev.temaId);
            const isComplete = gradedCount >= students;
            timelineItems.push({
              id: `eval_${ev.id}`,
              hora: '10:00',
              titulo: `Evaluar: ${ev.nombre}`,
              descripcion: topic?.nombre || '',
              estado: isComplete ? 'completado' : 'pendiente',
              path: '/calificaciones',
            });
          }
        }
      }

      // Ordenar timeline por hora
      timelineItems.sort((a, b) => a.hora.localeCompare(b.hora));

      // Limitar pendientes a 5, ordenados por mayor cantidad de pendientes
      pendingItems.sort((a, b) => b.pendientes - a.pendientes);

      return { items: timelineItems, pendientes: pendingItems.slice(0, 5) };
    },
    [activeGroupId, today],
    null
  );

  return {
    items: result?.items || [],
    pendientes: result?.pendientes || [],
    loading: result === null,
  };
}
