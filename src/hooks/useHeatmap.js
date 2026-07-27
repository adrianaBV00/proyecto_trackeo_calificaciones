import { useState, useEffect, useRef, useCallback } from 'react';
import { useAppContext } from '../context/AppContext.jsx';
import {
  getHeatmapData,
  getObservaciones,
  saveObservaciones as saveObservacionesService
} from '../services/heatmapService.js';
import { getPeriodosYActivo } from '../services/periodosGlobalesService.js';

/**
 * Hook para gestión del mapa de calor de dominio de conceptos.
 * Carga datos del heatmap cuando bimestre y materia están seleccionados,
 * gestiona observaciones con auto-guardado debounced a 2 segundos.
 * Usa periodos dinámicos desde periodosGlobales con fallback a 5 bimestres.
 *
 * @returns {{
 *   data: { alumnos: Array, conceptos: Array, matriz: Array } | null,
 *   loading: boolean,
 *   error: string | null,
 *   bimestre: number,
 *   setBimestre: Function,
 *   materia: string,
 *   setMateria: Function,
 *   selectedAlumno: string | null,
 *   setSelectedAlumno: Function,
 *   observaciones: { observaciones: string, planAccion: string },
 *   saveObservaciones: Function,
 *   periodosOptions: Array<{ id: number|string, nombre: string }>,
 *   esFallback: boolean
 * }}
 */
export function useHeatmap() {
  const { activeGroupId } = useAppContext();

  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [bimestre, setBimestre] = useState(null);
  const [materia, setMateria] = useState('');
  const [selectedAlumno, setSelectedAlumno] = useState(null);
  const [observaciones, setObservaciones] = useState({ observaciones: '', planAccion: '' });
  const [periodosOptions, setPeriodosOptions] = useState([]);
  const [esFallback, setEsFallback] = useState(true);

  // Ref para el timeout de debounce del auto-guardado
  const saveTimeoutRef = useRef(null);

  // Efecto: cargar periodos dinámicos desde periodosGlobales (o fallback a 5 bimestres)
  useEffect(() => {
    let cancelled = false;

    async function loadPeriodos() {
      try {
        const { periodos, periodoActivo, esFallback: fallback } = await getPeriodosYActivo();
        if (!cancelled) {
          setPeriodosOptions(periodos);
          setEsFallback(fallback);
          // Solo establecer bimestre si aún no se ha seleccionado uno
          if (periodoActivo) {
            setBimestre(prev => prev === null ? periodoActivo.id : prev);
          }
        }
      } catch {
        if (!cancelled) {
          // En caso de error, aplicar fallback manualmente
          const { getBimestresFallback, getBimestreActivoFallback } = await import('../services/periodosGlobalesService.js');
          setPeriodosOptions(getBimestresFallback());
          setEsFallback(true);
          setBimestre(prev => prev === null ? getBimestreActivoFallback() : prev);
        }
      }
    }

    loadPeriodos();

    return () => {
      cancelled = true;
    };
  }, []);

  // Efecto: cargar datos del heatmap cuando bimestre + materia están definidos y hay grupo activo
  useEffect(() => {
    let cancelled = false;

    if (!activeGroupId || !bimestre || !materia) {
      setData(null);
      return;
    }

    async function loadData() {
      setLoading(true);
      setError(null);

      try {
        const heatmapData = await getHeatmapData(activeGroupId, bimestre, materia);
        if (!cancelled) {
          setData(heatmapData);
        }
      } catch {
        if (!cancelled) {
          setError('No se pudieron cargar los datos del mapa de calor. Intente de nuevo.');
          setData(null);
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    loadData();

    return () => {
      cancelled = true;
    };
  }, [activeGroupId, bimestre, materia]);

  // Efecto: cargar observaciones cuando cambia el alumno seleccionado
  useEffect(() => {
    let cancelled = false;

    if (!selectedAlumno || !bimestre) {
      setObservaciones({ observaciones: '', planAccion: '' });
      return;
    }

    async function loadObservaciones() {
      try {
        const obs = await getObservaciones(selectedAlumno, bimestre);
        if (!cancelled) {
          setObservaciones(obs);
        }
      } catch {
        if (!cancelled) {
          setObservaciones({ observaciones: '', planAccion: '' });
        }
      }
    }

    loadObservaciones();

    return () => {
      cancelled = true;
    };
  }, [selectedAlumno, bimestre]);

  /**
   * Guarda observaciones con debounce de 2 segundos.
   * Cada llamada reinicia el temporizador.
   * @param {{ observaciones?: string, planAccion?: string }} obsData
   */
  const saveObservaciones = useCallback((obsData) => {
    // Actualizar estado local inmediatamente
    setObservaciones(prev => ({ ...prev, ...obsData }));

    // Limpiar timeout previo
    if (saveTimeoutRef.current) {
      clearTimeout(saveTimeoutRef.current);
    }

    // Programar guardado con debounce de 2 segundos
    saveTimeoutRef.current = setTimeout(async () => {
      if (!selectedAlumno || !bimestre) return;

      try {
        await saveObservacionesService(selectedAlumno, bimestre, obsData);
      } catch {
        setError('No se pudieron guardar las observaciones. Intente de nuevo.');
      }
    }, 2000);
  }, [selectedAlumno, bimestre]);

  // Limpiar timeout al desmontar
  useEffect(() => {
    return () => {
      if (saveTimeoutRef.current) {
        clearTimeout(saveTimeoutRef.current);
      }
    };
  }, []);

  return {
    data,
    loading,
    error,
    bimestre,
    setBimestre,
    materia,
    setMateria,
    selectedAlumno,
    setSelectedAlumno,
    observaciones,
    saveObservaciones,
    periodosOptions,
    esFallback
  };
}

export default useHeatmap;
