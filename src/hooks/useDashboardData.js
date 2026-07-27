import { useState, useCallback } from 'react';
import {
  getGroupAverage,
  getDashboardDistribution,
  getLowestAverageTopics,
  getStudentsRequiringSupport,
} from '../services';
import { generateDashboardPDF, downloadPDF } from '../services/pdfService.js';

/**
 * Hook que encapsula la lógica de datos del dashboard (tab Grupo).
 * Carga promedio general, distribución por dominio y áreas de oportunidad.
 * @param {string|null} activeGroupId - ID del grupo activo
 * @param {string|null} activePeriodoId - ID del periodo activo
 * @param {Array} topics - Lista de temas del grupo
 * @param {Object} group - Datos del grupo
 * @param {Array} students - Lista de estudiantes
 * @returns {Object} Estado y handlers del dashboard
 */
export function useDashboardData(activeGroupId, activePeriodoId, topics, group, students) {
  const [loading, setLoading] = useState(true);
  const [average, setAverage] = useState(null);
  const [distribution, setDistribution] = useState(null);
  const [areasOportunidad, setAreasOportunidad] = useState([]);
  const [selectedOpTopic, setSelectedOpTopic] = useState(null);
  const [supportStudents, setSupportStudents] = useState([]);
  const [loadingSupportStudents, setLoadingSupportStudents] = useState(false);

  /** Carga todos los datos del dashboard. */
  const loadData = useCallback(async () => {
    if (!activeGroupId) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const groupAvg = await getGroupAverage(activeGroupId);
      setAverage(groupAvg);

      if (topics.length > 0) {
        const distributions = await Promise.all(
          topics.map(topic => getDashboardDistribution(activeGroupId, topic.id, activePeriodoId || null))
        );
        let totalD = 0;
        let totalE = 0;
        let totalR = 0;
        for (const dist of distributions) {
          totalD += dist.destacado;
          totalE += dist.enDesarrollo;
          totalR += dist.requiereApoyo;
        }
        const total = totalD + totalE + totalR;
        setDistribution(total > 0
          ? { destacado: totalD, enDesarrollo: totalE, requiereApoyo: totalR, total }
          : null
        );
      } else {
        setDistribution(null);
      }

      const lowestTopics = await getLowestAverageTopics(activeGroupId, 3);
      setAreasOportunidad(lowestTopics);
    } catch (error) {
      console.error('Error al cargar dashboard:', error);
    } finally {
      setLoading(false);
    }
  }, [activeGroupId, activePeriodoId, topics]);

  /** Maneja clic en un área de oportunidad para mostrar estudiantes con bajo desempeño. */
  const handleOpportunityClick = useCallback(async (topicItem) => {
    const topicId = topicItem.topic.id;
    if (selectedOpTopic === topicId) {
      setSelectedOpTopic(null);
      setSupportStudents([]);
      return;
    }
    setSelectedOpTopic(topicId);
    setLoadingSupportStudents(true);
    try {
      const result = await getStudentsRequiringSupport(activeGroupId, topicId);
      setSupportStudents(result);
    } catch {
      setSupportStudents([]);
    } finally {
      setLoadingSupportStudents(false);
    }
  }, [activeGroupId, selectedOpTopic]);

  /** Exporta el dashboard como PDF. */
  const handleExportPDF = useCallback(() => {
    const groupData = {
      nombre: group?.nombre || 'Grupo',
      grado: group?.grado || '',
      promedio: average,
      totalEstudiantes: students.length,
      distribucion: distribution || { destacado: 0, enDesarrollo: 0, requiereApoyo: 0, total: 0 },
      areasOportunidad,
    };
    const doc = generateDashboardPDF(groupData);
    const filename = `dashboard_${group?.nombre || 'grupo'}_${new Date().toISOString().slice(0, 10)}`;
    downloadPDF(doc, filename);
  }, [group, average, students, distribution, areasOportunidad]);

  return {
    loading,
    average,
    distribution,
    areasOportunidad,
    selectedOpTopic,
    supportStudents,
    loadingSupportStudents,
    loadData,
    handleOpportunityClick,
    handleExportPDF,
  };
}
