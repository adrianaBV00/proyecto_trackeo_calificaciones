import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../data/db.js';
import {
  getBimestresFallback,
  getBimestreActivoFallback,
  determinarPeriodoActivo,
} from '../services/periodosGlobalesService.js';

/**
 * Hook reactivo para cargar los periodos globales del ciclo escolar activo.
 *
 * Usa `useLiveQuery` de Dexie para que cualquier cambio en las tablas
 * `ciclosEscolares` o `periodosGlobales` (crear, editar, eliminar un ciclo)
 * se refleje inmediatamente en el header del PeriodoSelector sin necesidad
 * de recargar la página o navegar.
 *
 * @returns {{
 *   periodos: Array<{ id: number|string, nombre: string, fechaInicio?: string, fechaFin?: string }>,
 *   periodoActivo: object|null,
 *   esFallback: boolean,
 *   loading: boolean,
 *   error: string|null
 * }}
 */
export default function usePeriodosGlobales() {
  const result = useLiveQuery(async () => {
    try {
      // 1. Buscar ciclo escolar activo (fechaFin >= hoy)
      const hoy = new Date().toISOString().split('T')[0];
      const ciclos = await db.ciclosEscolares.toArray();
      const cicloActivo = ciclos.find(c => c.fechaFin >= hoy) || null;

      if (!cicloActivo) {
        // Sin ciclo activo → fallback
        const bimestres = getBimestresFallback();
        const bimestreActivoNum = getBimestreActivoFallback();
        const periodoActivo = bimestres.find(b => b.id === bimestreActivoNum);
        return { periodos: bimestres, periodoActivo, esFallback: true, error: null };
      }

      // 2. Cargar periodos del ciclo activo
      const periodosGlobales = await db.periodosGlobales
        .where('cicloEscolarId')
        .equals(cicloActivo.id)
        .toArray();

      // Ordenar por fechaInicio
      periodosGlobales.sort((a, b) => a.fechaInicio.localeCompare(b.fechaInicio));

      if (periodosGlobales.length > 0) {
        const periodoActivo = determinarPeriodoActivo(periodosGlobales);
        return { periodos: periodosGlobales, periodoActivo, esFallback: false, error: null };
      }

      // Ciclo existe pero sin periodos → fallback
      const bimestres = getBimestresFallback();
      const bimestreActivoNum = getBimestreActivoFallback();
      const periodoActivo = bimestres.find(b => b.id === bimestreActivoNum);
      return { periodos: bimestres, periodoActivo, esFallback: true, error: null };
    } catch (err) {
      return { periodos: [], periodoActivo: null, esFallback: true, error: err.message || 'Error al cargar periodos' };
    }
  }, []); // useLiveQuery se suscribe automáticamente a las tablas accedidas

  // useLiveQuery retorna undefined mientras carga
  if (result === undefined) {
    return {
      periodos: [],
      periodoActivo: null,
      esFallback: true,
      loading: true,
      error: null,
    };
  }

  return {
    periodos: result.periodos,
    periodoActivo: result.periodoActivo,
    esFallback: result.esFallback,
    loading: false,
    error: result.error,
  };
}
