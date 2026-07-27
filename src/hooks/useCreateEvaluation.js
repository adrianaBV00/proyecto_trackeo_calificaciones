import { useState, useCallback, useMemo } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { useAppContext } from '../context/AppContext.jsx';
import {
  createTopic,
  createEvaluation,
  updateEvaluation,
  createEventFromEvaluation,
} from '../services';
import { db } from '../data/db.js';

/**
 * Hook reutilizable para crear o editar una evaluación.
 *
 * Encapsula:
 * - Auto-creación del "tema" intermedio según asignaturaId (o tema "General" si no hay)
 * - Llamada a createEvaluation / updateEvaluation
 * - Creación de evento de calendario (no bloqueante)
 *
 * @returns {{
 *   loading: boolean,
 *   submitEvaluation: (data: object, editingEvaluation?: object|null) => Promise<boolean>,
 *   asignaturaMap: Record<string, string>,
 *   topics: Array,
 * }}
 */
export function useCreateEvaluation() {
  const { activeGroupId } = useAppContext();
  const [loading, setLoading] = useState(false);

  // Temas reactivos del grupo activo
  const topics = useLiveQuery(
    () =>
      activeGroupId
        ? db.temas.where('grupoId').equals(activeGroupId).toArray()
        : Promise.resolve([]),
    [activeGroupId],
    []
  );

  // Mapa id → nombre de asignaturas para resolver nombres al crear temas
  const asignaturas = useLiveQuery(
    () => db.asignaturas?.toArray().catch(() => []) ?? Promise.resolve([]),
    [],
    []
  );

  // useMemo para que la referencia sea estable y el useCallback pueda depender de ella
  const asignaturaMap = useMemo(() => {
    const map = {};
    (asignaturas || []).forEach(a => {
      map[String(a.id)] = a.nombre;
    });
    return map;
  }, [asignaturas]);

  // Periodos globales — para auto-detectar periodoId cuando el caller no lo provee
  const periodosGlobales = useLiveQuery(
    () => db.periodosGlobales?.toArray().catch(() => []) ?? Promise.resolve([]),
    [],
    []
  );

  /**
   * Crea o edita una evaluación aplicando la lógica de auto-tema.
   *
   * @param {object} data — payload de EvaluationForm.onSubmit
   * @param {object|null} editingEvaluation — si es edición, el registro original
   * @returns {Promise<{ ok: false }|{ ok: true, evalId: string, temaId: string, asignaturaId: string|null }>}
   * @throws {Error} propaga errores de servicio para que el caller los maneje
   */
  const submitEvaluation = useCallback(
    async (data, editingEvaluation = null) => {
      setLoading(true);
      try {
        if (editingEvaluation) {
          // ── Editar evaluación existente ────────────────────────────────────
          await updateEvaluation(editingEvaluation.id, data);
          return { ok: true, evalId: editingEvaluation.id, temaId: editingEvaluation.temaId, asignaturaId: data.asignaturaId || null };
        }

        // ── Crear nueva evaluación ─────────────────────────────────────────
        if (!activeGroupId) return { ok: false };

        const selectedAsignaturaId = data.asignaturaId || null;
        let temaId = null;

        if (selectedAsignaturaId) {
          // Buscar o crear tema para esta asignatura en el grupo
          const existingTema = (topics || []).find(
            t => String(t.asignaturaId) === String(selectedAsignaturaId)
          );
          if (existingTema) {
            temaId = existingTema.id;
          } else {
            const asigNombre = asignaturaMap[String(selectedAsignaturaId)] || 'General';
            temaId = await createTopic({
              grupoId: activeGroupId,
              nombre: asigNombre,
              asignaturaId: Number(selectedAsignaturaId),
            });
          }
        } else {
          // Sin asignatura: buscar o crear tema "General"
          const existingGeneral = (topics || []).find(t => !t.asignaturaId);
          if (existingGeneral) {
            temaId = existingGeneral.id;
          } else {
            temaId = await createTopic({
              grupoId: activeGroupId,
              nombre: 'General',
              asignaturaId: null,
            });
          }
        }

        // Auto-detectar periodoId por fecha cuando el caller no lo provee.
        // Esto garantiza que evaluaciones creadas desde Planeación aparezcan
        // en el Mapa de Dominio por Concepto, que filtra estrictamente por periodoId.
        let finalPeriodoId = data.periodoId || null;
        if (!finalPeriodoId && data.fecha && (periodosGlobales || []).length > 0) {
          const match = periodosGlobales.find(
            p => data.fecha >= p.fechaInicio && data.fecha <= p.fechaFin
          );
          if (match) finalPeriodoId = String(match.id);
        }

        const evalId = await createEvaluation({ ...data, temaId, periodoId: finalPeriodoId });

        // Crear evento en calendario — solo si el caller no maneja su propio evento
        // (PlaneacionSemanalScreen ya crea el evento y lo vincula con evaluacionId)
        if (data.fecha && !data._skipCalendarEvent) {
          try {
            await createEventFromEvaluation(
              { id: evalId, nombre: data.nombre, fecha: data.fecha },
              activeGroupId,
              temaId
            );
          } catch {
            /* non-blocking: ignorar si falla */
          }
        }

        return { ok: true, evalId, temaId, asignaturaId: selectedAsignaturaId };
      } finally {
        setLoading(false);
      }
    },
    [activeGroupId, topics, asignaturaMap, periodosGlobales]
  );

  return { loading, submitEvaluation, asignaturaMap, topics: topics || [] };
}
