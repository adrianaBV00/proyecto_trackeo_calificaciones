import { useState, useEffect, useCallback } from 'react';
import { db } from '../data/db.js';
import definicionLogros from '../data/definicionLogros.json';

/**
 * Hook de gamificación que detecta y gestiona logros y rachas del docente.
 *
 * Detección automática de:
 * - Racha de días pasando lista (3, 5, 10 días consecutivos)
 * - Primera calificación registrada
 * - Todas las evaluaciones calificadas en una semana
 * - Primer reporte enviado a padres
 * - 7 días usando la app
 *
 * Los logros se acumulan visualmente, NO generan notificaciones push.
 * Se pueden ocultar desde configuración (localStorage).
 *
 * @returns {{ logros: Array, rachaActual: number, loading: boolean, visible: boolean, toggleVisible: Function }}
 */
export function useLogros() {
  const [logros, setLogros] = useState([]);
  const [rachaActual, setRachaActual] = useState(0);
  const [loading, setLoading] = useState(true);
  const [visible, setVisible] = useState(() => {
    const stored = localStorage.getItem('logros_visible');
    return stored === null ? true : stored === 'true';
  });

  const toggleVisible = useCallback(() => {
    setVisible(prev => {
      const next = !prev;
      localStorage.setItem('logros_visible', String(next));
      return next;
    });
  }, []);

  useEffect(() => {
    let cancelled = false;

    async function detectarLogros() {
      try {
        // Cargar logros ya obtenidos
        const logrosExistentes = await db.logros.toArray();
        const logrosObtenidos = new Set(logrosExistentes.map(l => l.tipo));

        const nuevosLogros = [];
        const today = new Date().toISOString().split('T')[0];

        // --- Detección de racha de asistencia (días pasando lista) ---
        const rachaAsistencia = await calcularRachaAsistencia();
        if (!cancelled) setRachaActual(rachaAsistencia);

        // Logros de racha
        const rachasConfig = [
          { id: 'racha_asistencia_3', meta: 3 },
          { id: 'racha_asistencia_5', meta: 5 },
          { id: 'racha_asistencia_10', meta: 10 },
        ];

        for (const racha of rachasConfig) {
          if (!logrosObtenidos.has(racha.id) && rachaAsistencia >= racha.meta) {
            nuevosLogros.push({
              tipo: racha.id,
              fecha: today,
              meta: racha.meta,
            });
          }
        }

        // --- Primera calificación ---
        if (!logrosObtenidos.has('primera_calificacion')) {
          const count = await db.calificaciones.count();
          if (count > 0) {
            nuevosLogros.push({ tipo: 'primera_calificacion', fecha: today, meta: 1 });
          }
        }

        // --- Evaluaciones completas esta semana ---
        if (!logrosObtenidos.has('evaluaciones_semana')) {
          const semanaCompleta = await verificarEvaluacionesSemana();
          if (semanaCompleta) {
            nuevosLogros.push({ tipo: 'evaluaciones_semana', fecha: today, meta: 1 });
          }
        }

        // --- Primer reporte enviado ---
        if (!logrosObtenidos.has('primer_reporte')) {
          const reportes = await db.retroalimentaciones.count();
          if (reportes > 0) {
            nuevosLogros.push({ tipo: 'primer_reporte', fecha: today, meta: 1 });
          }
        }

        // --- Uso continuo 7 días ---
        if (!logrosObtenidos.has('uso_continuo_7')) {
          const diasUso = await calcularDiasUso();
          if (diasUso >= 7) {
            nuevosLogros.push({ tipo: 'uso_continuo_7', fecha: today, meta: 7 });
          }
        }

        // Guardar nuevos logros detectados
        if (nuevosLogros.length > 0) {
          await db.logros.bulkAdd(nuevosLogros);
        }

        // Compilar lista de logros con definiciones
        const todosLogros = await db.logros.toArray();
        const logrosConInfo = definicionLogros.map(def => {
          const obtenido = todosLogros.find(l => l.tipo === def.id);
          return {
            ...def,
            completado: !!obtenido,
            fecha: obtenido?.fecha || null,
          };
        });

        if (!cancelled) {
          setLogros(logrosConInfo);
          setLoading(false);
        }
      } catch (err) {
        console.warn('Error al detectar logros:', err);
        if (!cancelled) {
          setLogros([]);
          setLoading(false);
        }
      }
    }

    detectarLogros();
    return () => { cancelled = true; };
  }, []);

  return { logros, rachaActual, loading, visible, toggleVisible };
}

/**
 * Calcula la racha actual de días consecutivos pasando lista.
 * Busca hacia atrás desde hoy contando días con al menos un registro de asistencia.
 * @returns {Promise<number>} Días consecutivos
 */
async function calcularRachaAsistencia() {
  try {
    // Obtener todas las fechas únicas de asistencia ordenadas descendente
    const asistencias = await db.asistencias.orderBy('fecha').reverse().toArray();
    if (asistencias.length === 0) return 0;

    const fechasUnicas = [...new Set(asistencias.map(a => a.fecha))].sort().reverse();
    if (fechasUnicas.length === 0) return 0;

    const today = new Date();
    today.setHours(0, 0, 0, 0);

    let racha = 0;
    let current = new Date(today);

    for (let i = 0; i < 30; i++) {
      const fechaStr = current.toISOString().split('T')[0];
      const dayOfWeek = current.getDay();

      // Saltar fines de semana (sábado=6, domingo=0)
      if (dayOfWeek === 0 || dayOfWeek === 6) {
        current.setDate(current.getDate() - 1);
        continue;
      }

      if (fechasUnicas.includes(fechaStr)) {
        racha++;
      } else {
        // Si es hoy y no ha pasado lista aún, no rompe la racha
        if (i === 0) {
          current.setDate(current.getDate() - 1);
          continue;
        }
        break;
      }
      current.setDate(current.getDate() - 1);
    }

    return racha;
  } catch {
    return 0;
  }
}

/**
 * Verifica si todas las evaluaciones de la semana actual están calificadas.
 * @returns {Promise<boolean>}
 */
async function verificarEvaluacionesSemana() {
  try {
    const now = new Date();
    const dayOfWeek = now.getDay();
    const monday = new Date(now);
    monday.setDate(now.getDate() - (dayOfWeek === 0 ? 6 : dayOfWeek - 1));
    const mondayStr = monday.toISOString().split('T')[0];
    const sundayDate = new Date(monday);
    sundayDate.setDate(monday.getDate() + 6);
    const sundayStr = sundayDate.toISOString().split('T')[0];

    // Buscar evaluaciones de esta semana
    const evaluaciones = await db.evaluaciones
      .where('fecha')
      .between(mondayStr, sundayStr, true, true)
      .toArray();

    if (evaluaciones.length === 0) return false;

    // Verificar que cada evaluación tiene al menos una calificación
    for (const ev of evaluaciones) {
      const count = await db.calificaciones
        .where('evaluacionId')
        .equals(ev.id)
        .count();
      if (count === 0) return false;
    }

    return true;
  } catch {
    return false;
  }
}

/**
 * Calcula cuántos días distintos se ha usado la app (basado en registros de asistencia y calificaciones).
 * @returns {Promise<number>}
 */
async function calcularDiasUso() {
  try {
    const fechasAsistencia = await db.asistencias.orderBy('fecha').uniqueKeys();
    const calificaciones = await db.calificaciones.toArray();
    const fechasCalif = [...new Set(calificaciones.map(c => c.fechaRegistro?.split('T')[0]).filter(Boolean))];

    const todasFechas = new Set([...fechasAsistencia, ...fechasCalif]);
    return todasFechas.size;
  } catch {
    return 0;
  }
}
