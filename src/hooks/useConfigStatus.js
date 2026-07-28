import { useState, useEffect } from 'react';
import { db } from '../data/db.js';
import { useAppContext } from '../context/AppContext.jsx';

/**
 * Hook que verifica el estado de configuración del sistema.
 * Retorna el progreso de cada paso esencial para el onboarding.
 */
export default function useConfigStatus() {
  const { activeGroupId } = useAppContext();

  const [status, setStatus] = useState({
    ciclo: false,
    grupos: false,
    asignaturas: false,
    areas: false,
    temas: false,
    ponderaciones: false,
    loading: true,
  });

  useEffect(() => {
    let cancelled = false;

    async function checkStatus() {
      try {
        const [ciclos, grupos, asignaturas, areas, temas, ponderaciones] = await Promise.all([
          db.ciclosEscolares?.count().catch(() => 0) ?? Promise.resolve(0),
          db.grupos?.count().catch(() => 0) ?? Promise.resolve(0),
          db.asignaturas?.count().catch(() => 0) ?? Promise.resolve(0),
          db.areasEvaluacion?.count().catch(() => 0) ?? Promise.resolve(0),
          activeGroupId
            ? db.temas.where('grupoId').equals(activeGroupId).count().catch(() => 0)
            : db.temas?.count().catch(() => 0) ?? Promise.resolve(0),
          db.ponderaciones?.count().catch(() => 0) ?? Promise.resolve(0),
        ]);

        if (!cancelled) {
          setStatus({
            ciclo: ciclos > 0,
            grupos: grupos > 0,
            asignaturas: asignaturas > 0,
            areas: areas > 0,
            temas: temas > 0,
            ponderaciones: ponderaciones > 0,
            loading: false,
          });
        }
      } catch {
        if (!cancelled) {
          setStatus(prev => ({ ...prev, loading: false }));
        }
      }
    }

    checkStatus();
    return () => { cancelled = true; };
  }, [activeGroupId]);

  const completados = [status.ciclo, status.grupos, status.asignaturas, status.areas, status.temas, status.ponderaciones].filter(Boolean).length;
  const total = 6;
  const porcentaje = Math.round((completados / total) * 100);
  const todoCompleto = completados === total;

  return { ...status, completados, total, porcentaje, todoCompleto };
}
