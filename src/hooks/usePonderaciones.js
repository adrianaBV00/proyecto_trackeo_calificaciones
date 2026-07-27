import { useState, useEffect, useCallback } from 'react';
import {
  getAreasEvaluacion,
  createAreaEvaluacion,
  deleteAreaEvaluacion,
  getPonderaciones,
  savePonderaciones,
  getUmbrales,
  saveUmbrales as saveUmbralesService
} from '../services/ponderacionService.js';

/**
 * Hook para gestión de áreas de evaluación, ponderaciones y umbrales del semáforo.
 * Carga áreas y umbrales al montar; expone funciones CRUD con manejo de estado.
 *
 * @returns {{
 *   areas: Array<{ id, nombre, createdAt }>,
 *   pesos: Array<{ areaId, peso }>,
 *   umbrales: { verde: number, amarillo: number },
 *   loading: boolean,
 *   error: string | null,
 *   createArea: (nombre: string) => Promise<void>,
 *   deleteArea: (areaId: string) => Promise<void>,
 *   loadPesos: (materiaId: string, bimestre: number) => Promise<void>,
 *   savePesos: (materiaId: string, bimestre: number, pesos: Array<{ areaId: string, peso: number }>) => Promise<void>,
 *   saveUmbrales: (umbralesData: { verde: number, amarillo: number }) => Promise<void>
 * }}
 */
export function usePonderaciones() {
  const [areas, setAreas] = useState([]);
  const [pesos, setPesos] = useState([]);
  const [umbrales, setUmbrales] = useState({ verde: 8, amarillo: 6 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // Carga inicial de áreas y umbrales al montar
  useEffect(() => {
    let cancelled = false;

    async function loadInitialData() {
      try {
        const [areasData, umbralesData] = await Promise.all([
          getAreasEvaluacion(),
          getUmbrales()
        ]);

        if (!cancelled) {
          setAreas(areasData);
          setUmbrales(umbralesData);
        }
      } catch {
        if (!cancelled) {
          setError('No se pudieron cargar los datos de configuración');
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    loadInitialData();

    return () => {
      cancelled = true;
    };
  }, []);

  /**
   * Carga pesos para una combinación de materia y bimestre.
   * @param {string} materiaId
   * @param {number} bimestre
   */
  const loadPesos = useCallback(async (materiaId, bimestre) => {
    setError(null);
    setLoading(true);

    try {
      const pesosData = await getPonderaciones(materiaId, bimestre);
      setPesos(pesosData);
    } catch (err) {
      setError(err.message || 'No se pudieron cargar las ponderaciones');
    } finally {
      setLoading(false);
    }
  }, []);

  /**
   * Crea una nueva área de evaluación.
   * @param {string} nombre - 1-50 caracteres, no solo espacios
   */
  const createArea = useCallback(async (nombre) => {
    setError(null);
    setLoading(true);

    try {
      await createAreaEvaluacion(nombre);
      const areasData = await getAreasEvaluacion();
      setAreas(areasData);
    } catch (err) {
      setError(err.message || 'No se pudo crear el área de evaluación');
    } finally {
      setLoading(false);
    }
  }, []);

  /**
   * Elimina un área de evaluación.
   * @param {string} areaId
   */
  const deleteArea = useCallback(async (areaId) => {
    setError(null);
    setLoading(true);

    try {
      await deleteAreaEvaluacion(areaId);
      const areasData = await getAreasEvaluacion();
      setAreas(areasData);
    } catch (err) {
      setError(err.message || 'No se pudo eliminar el área de evaluación');
    } finally {
      setLoading(false);
    }
  }, []);

  /**
   * Guarda ponderaciones para una materia y bimestre (suma debe ser 100%).
   * @param {string} materiaId
   * @param {number} bimestre
   * @param {Array<{ areaId: string, peso: number }>} pesosData
   */
  const savePesos = useCallback(async (materiaId, bimestre, pesosData) => {
    setError(null);
    setLoading(true);

    try {
      await savePonderaciones(materiaId, bimestre, pesosData);
      const updatedPesos = await getPonderaciones(materiaId, bimestre);
      setPesos(updatedPesos);
    } catch (err) {
      setError(err.message || 'No se pudieron guardar las ponderaciones');
    } finally {
      setLoading(false);
    }
  }, []);

  /**
   * Guarda umbrales del semáforo (verde > amarillo, ambos 0-10).
   * @param {{ verde: number, amarillo: number }} umbralesData
   */
  const saveUmbrales = useCallback(async (umbralesData) => {
    setError(null);
    setLoading(true);

    try {
      await saveUmbralesService(umbralesData);
      const updatedUmbrales = await getUmbrales();
      setUmbrales(updatedUmbrales);
    } catch (err) {
      setError(err.message || 'No se pudieron guardar los umbrales');
    } finally {
      setLoading(false);
    }
  }, []);

  return {
    areas,
    pesos,
    umbrales,
    loading,
    error,
    createArea,
    deleteArea,
    loadPesos,
    savePesos,
    saveUmbrales
  };
}

export default usePonderaciones;
