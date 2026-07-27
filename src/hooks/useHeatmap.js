import { useState, useEffect, useRef, useCallback } from 'react';
import { useAppContext } from '../context/AppContext.jsx';
import {
  getHeatmapData,
  getObservaciones,
  saveObservaciones as saveObservacionesService
} from '../services/heatmapService.js';

/**
 * Determina el bimestre activo según el mes dentro del ciclo escolar.
 * Ciclo: agosto-julio. Bimestres: 1(ago-sep), 2(oct-nov), 3(dic-ene), 4(feb-mar), 5(abr-jul)
 * @returns {number} 1-5
 */
function getBimestreActivo() {
  const month = new Date().getMonth() + 1;
  if (month >= 8 && month <= 9) return 1;
  if (month >= 10 && month <= 11) return 2;
  if (month === 12 || month === 1) return 3;
  if (month >= 2 && month <= 3) return 4;
  return 5;
}

/**
 * Hook para gestión del mapa de calor de dominio de conceptos.
 * Carga datos del heatmap cuando bimestre y materia están seleccionados,
 * gestiona observaciones con auto-guardado debounced a 2 segundos.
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
 *   saveObservaciones: Function
 * }}
 */
export function useHeatmap() {
  const { activeGroupId } = useAppContext();

  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [bimestre, setBimestre] = useState(getBimestreActivo);
  const [materia, setMateria] = useState('');
  const [selectedAlumno, setSelectedAlumno] = useState(null);
  const [observaciones, setObservaciones] = useState({ observaciones: '', planAccion: '' });

  // Ref para el timeout de debounce del auto-guardado
  const saveTimeoutRef = useRef(null);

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
    saveObservaciones
  };
}

export default useHeatmap;
