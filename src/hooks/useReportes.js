import { useState, useEffect, useCallback } from 'react';
import { useAppContext } from '../context/AppContext.jsx';
import { getReporteData, exportToPDF } from '../services/reportesService.js';
import { db } from '../data/db.js';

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
 * Hook para gestión de reportes de calificaciones.
 * Carga datos del reporte cuando grupo y bimestre están seleccionados,
 * gestiona observaciones con guardado al perder foco, y exportación a PDF.
 *
 * @returns {{
 *   reporteData: object | null,
 *   loading: boolean,
 *   grupo: string | null,
 *   setGrupo: Function,
 *   bimestre: number,
 *   setBimestre: Function,
 *   alumno: string | null,
 *   setAlumno: Function,
 *   observaciones: string,
 *   setObservaciones: Function,
 *   saveObservaciones: Function,
 *   exportPDF: Function,
 *   exporting: boolean
 * }}
 */
export function useReportes() {
  const { activeGroupId } = useAppContext();

  const [reporteData, setReporteData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [grupo, setGrupo] = useState(activeGroupId || null);
  const [bimestre, setBimestre] = useState(getBimestreActivo);
  const [alumno, setAlumno] = useState(null);
  const [observaciones, setObservaciones] = useState('');
  const [exporting, setExporting] = useState(false);

  // Sincronizar grupo cuando cambia el activeGroupId del contexto
  useEffect(() => {
    if (activeGroupId) {
      setGrupo(activeGroupId);
    }
  }, [activeGroupId]);

  // Cargar datos del reporte cuando grupo + bimestre están definidos
  useEffect(() => {
    let cancelled = false;

    if (!grupo || !bimestre) {
      setReporteData(null);
      return;
    }

    async function loadReporteData() {
      setLoading(true);
      try {
        const data = await getReporteData({
          grupoId: grupo,
          bimestre,
          estudianteId: alumno || undefined
        });
        if (!cancelled) {
          setReporteData(data);
        }
      } catch {
        if (!cancelled) {
          setReporteData(null);
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    loadReporteData();

    return () => {
      cancelled = true;
    };
  }, [grupo, bimestre, alumno]);

  // Cargar observaciones desde la base de datos cuando cambian los filtros
  useEffect(() => {
    let cancelled = false;

    if (!grupo || !bimestre) {
      setObservaciones('');
      return;
    }

    async function loadObservaciones() {
      try {
        // El estudianteId para "Todos" se guarda como cadena vacía
        const estudianteId = alumno || '';
        const registro = await db.observacionesReporte
          .where('[grupoId+estudianteId+bimestre]')
          .equals([grupo, estudianteId, bimestre])
          .first();

        if (!cancelled) {
          setObservaciones(registro ? registro.texto : '');
        }
      } catch {
        if (!cancelled) {
          setObservaciones('');
        }
      }
    }

    loadObservaciones();

    return () => {
      cancelled = true;
    };
  }, [grupo, bimestre, alumno]);

  /**
   * Guarda observaciones en la base de datos.
   * Se invoca desde el componente al perder foco (onBlur).
   * Limita el texto a 500 caracteres máximo.
   */
  const saveObservaciones = useCallback(async () => {
    if (!grupo || !bimestre) return;

    try {
      const estudianteId = alumno || '';
      const texto = observaciones.slice(0, 500);

      // Buscar registro existente
      const existente = await db.observacionesReporte
        .where('[grupoId+estudianteId+bimestre]')
        .equals([grupo, estudianteId, bimestre])
        .first();

      if (existente) {
        await db.observacionesReporte.update(existente.id, {
          texto,
          updatedAt: new Date().toISOString()
        });
      } else {
        await db.observacionesReporte.add({
          grupoId: grupo,
          estudianteId,
          bimestre,
          texto,
          updatedAt: new Date().toISOString()
        });
      }
    } catch {
      // Error silencioso - la observación se mantiene en estado local
    }
  }, [grupo, bimestre, alumno, observaciones]);

  /**
   * Exporta el reporte a PDF.
   * @param {React.RefObject} containerRef - Ref al contenedor DOM del reporte
   * @param {{ nombre: string, bimestre: number, fecha: string, maestro: string }} metadata
   * @returns {Promise<void>}
   */
  const handleExportPDF = useCallback(async (containerRef, metadata) => {
    if (!containerRef?.current) return;

    setExporting(true);
    try {
      const blob = await exportToPDF(containerRef.current, metadata);
      // Descargar el PDF generado
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `reporte_${metadata.nombre || 'grupo'}_bimestre${metadata.bimestre || ''}.pdf`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
    } catch {
      throw new Error('No se pudo exportar el PDF. Intente nuevamente.');
    } finally {
      setExporting(false);
    }
  }, []);

  return {
    reporteData,
    loading,
    grupo,
    setGrupo,
    bimestre,
    setBimestre,
    alumno,
    setAlumno,
    observaciones,
    setObservaciones,
    saveObservaciones,
    exportPDF: handleExportPDF,
    exporting
  };
}

export default useReportes;
