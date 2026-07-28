import { useState, useCallback } from 'react';
import {
  getGradesByStudentAndTopic,
  getEvaluationsByTopic,
  detectDescendingTrend,
  calculateStudentVsGroupDifference,
  calculateSimpleAverage,
} from '../services';

/**
 * Hook que encapsula la lógica de datos del progreso del estudiante.
 * Genera datos para el gráfico de línea, detecta tendencias y calcula estadísticas.
 * @param {string|null} activeGroupId - ID del grupo activo
 * @param {Array} topics - Lista de temas del grupo
 * @returns {Object} Estado y handlers del progreso
 */
export function useProgressData(activeGroupId, topics) {
  const [selectedStudentId, setSelectedStudentId] = useState('');
  const [selectedTopicId, setSelectedTopicId] = useState('');
  const [loading, setLoading] = useState(false);
  const [chartData, setChartData] = useState([]);
  const [descendingSegments, setDescendingSegments] = useState({});
  const [alerts, setAlerts] = useState([]);
  const [stats, setStats] = useState(null);
  const [insufficientData, setInsufficientData] = useState(false);
  const [availableGrades, setAvailableGrades] = useState([]);
  const [error, setError] = useState(null);

  /**
   * Calcula estadísticas: promedio general, por tema y diferencia vs grupo.
   * @param {Array} targetTopics - Temas a evaluar
   * @param {Object} allGradesMap - Mapa topicId → calificaciones enriquecidas
   * @param {string} studentId - ID del estudiante
   * @param {string} groupId - ID del grupo
   */
  const computeStats = useCallback(async (targetTopics, allGradesMap, studentId, groupId) => {
    try {
      const allGrades = Object.values(allGradesMap).flat();
      const generalAverage = allGrades.length > 0 ? calculateSimpleAverage(allGrades) : null;
      const topicStats = [];

      for (const topic of targetTopics) {
        const topicGrades = allGradesMap[topic.id];
        const topicAvg = topicGrades.length > 0 ? calculateSimpleAverage(topicGrades) : null;
        let difference = null;

        if (topicAvg !== null && groupId) {
          const vsGroup = await calculateStudentVsGroupDifference(studentId, groupId, topic.id);
          difference = vsGroup.difference;
        }

        topicStats.push({
          topicId: topic.id,
          topicName: topic.nombre,
          average: topicAvg !== null ? Math.round(topicAvg * 10) / 10 : null,
          difference: difference !== null ? Math.round(difference * 10) / 10 : null,
        });
      }

      let generalDifference = null;
      const validStats = topicStats.filter(t => t.difference !== null);
      if (validStats.length > 0) {
        generalDifference = Math.round(
          (validStats.reduce((sum, t) => sum + t.difference, 0) / validStats.length) * 10
        ) / 10;
      }

      setStats({
        generalAverage: generalAverage !== null ? Math.round(generalAverage * 10) / 10 : null,
        generalDifference,
        topicStats,
      });
    } catch {
      setStats(null);
    }
  }, []);

  /** Carga los datos de progreso del estudiante seleccionado. */
  const loadData = useCallback(async () => {
    if (!selectedStudentId || !activeGroupId) {
      setChartData([]);
      setDescendingSegments({});
      setAlerts([]);
      setStats(null);
      setInsufficientData(false);
      setAvailableGrades([]);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const targetTopics = selectedTopicId
        ? topics.filter(t => t.id === selectedTopicId)
        : topics;

      if (targetTopics.length === 0) {
        setChartData([]);
        setInsufficientData(true);
        return;
      }

      // Recopilar calificaciones por tema
      const allGradesMap = {};
      let totalGradesCount = 0;

      for (const topic of targetTopics) {
        const [grades, evaluations] = await Promise.all([
          getGradesByStudentAndTopic(selectedStudentId, topic.id),
          getEvaluationsByTopic(topic.id),
        ]);
        const enriched = grades.map(grade => {
          const ev = evaluations.find(e => e.id === grade.evaluacionId);
          return {
            ...grade,
            evaluationName: ev ? ev.nombre : 'Evaluación',
            evaluationDate: ev ? ev.fecha : grade.fechaRegistro,
            topicId: topic.id,
            topicName: topic.nombre,
          };
        }).sort((a, b) => new Date(a.evaluationDate) - new Date(b.evaluationDate));

        allGradesMap[topic.id] = enriched;
        totalGradesCount += enriched.length;
      }

      // Verificar datos insuficientes
      if (totalGradesCount < 2) {
        setInsufficientData(true);
        setChartData([]);
        setDescendingSegments({});
        setAlerts([]);
        setAvailableGrades(Object.values(allGradesMap).flat());
        if (totalGradesCount > 0) {
          await computeStats(targetTopics, allGradesMap, selectedStudentId, activeGroupId);
        } else {
          setStats(null);
        }
        return;
      }

      setInsufficientData(false);
      setAvailableGrades([]);

      // Construir evaluaciones únicas en orden cronológico
      const allEvaluations = [];
      const seenEvals = new Set();
      for (const topic of targetTopics) {
        for (const grade of allGradesMap[topic.id]) {
          const key = `${grade.evaluationDate}_${grade.evaluationName}`;
          if (!seenEvals.has(key)) {
            seenEvals.add(key);
            allEvaluations.push({ key, name: grade.evaluationName, date: grade.evaluationDate });
          }
        }
      }
      allEvaluations.sort((a, b) => new Date(a.date) - new Date(b.date));

      // Datos del gráfico
      const formattedData = allEvaluations.map(evalItem => {
        const point = { name: evalItem.name };
        for (const topic of targetTopics) {
          const g = allGradesMap[topic.id].find(
            gr => `${gr.evaluationDate}_${gr.evaluationName}` === evalItem.key
          );
          point[topic.nombre] = g ? g.valor : null;
        }
        return point;
      });
      setChartData(formattedData);

      // Detectar tendencias descendentes
      const segments = {};
      const descendingAlerts = [];
      for (const topic of targetTopics) {
        const topicGrades = allGradesMap[topic.id];
        const trends = detectDescendingTrend(topicGrades);
        if (trends.length > 0) {
          const globalIndices = new Set();
          for (const trend of trends) {
            for (let i = trend.startIndex; i <= trend.endIndex; i++) {
              const grade = topicGrades[i];
              const idx = allEvaluations.findIndex(
                e => e.key === `${grade.evaluationDate}_${grade.evaluationName}`
              );
              if (idx >= 0) globalIndices.add(idx);
            }
            descendingAlerts.push({
              topicName: topic.nombre,
              grades: trend.grades.map(g => g.valor),
            });
          }
          segments[topic.id] = Array.from(globalIndices);
        } else {
          segments[topic.id] = [];
        }
      }
      setDescendingSegments(segments);
      setAlerts(descendingAlerts);
      await computeStats(targetTopics, allGradesMap, selectedStudentId, activeGroupId);
    } catch (err) {
      console.error('Error al cargar progreso:', err);
      setChartData([]);
      setDescendingSegments({});
      setAlerts([]);
      setStats(null);
      setError('Error al cargar los datos de progreso.');
    } finally {
      setLoading(false);
    }
  }, [selectedStudentId, selectedTopicId, activeGroupId, topics, computeStats]);

  /** Resetea la selección al cambiar de grupo. */
  const resetSelection = useCallback(() => {
    setSelectedStudentId('');
    setSelectedTopicId('');
  }, []);

  return {
    selectedStudentId,
    setSelectedStudentId,
    selectedTopicId,
    setSelectedTopicId,
    loading,
    chartData,
    descendingSegments,
    alerts,
    stats,
    insufficientData,
    availableGrades,
    error,
    loadData,
    resetSelection,
  };
}
