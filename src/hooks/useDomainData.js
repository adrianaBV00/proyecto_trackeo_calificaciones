import { useState, useCallback } from 'react';
import {
  calculateDomainLevel,
  getGradesByStudentAndTopic,
  getEvaluationsByTopic,
} from '../services';

/**
 * Hook que encapsula la lógica de datos de dominio por tema.
 * Calcula el nivel de dominio de cada estudiante para el tema seleccionado.
 * @param {string|null} activeTopicId - ID del tema activo
 * @param {Array} students - Lista de estudiantes del grupo
 * @returns {Object} Estado y handlers del dominio
 */
export function useDomainData(activeTopicId, students) {
  const [chartData, setChartData] = useState([]);
  const [loading, setLoading] = useState(false);
  const [selectedStudent, setSelectedStudent] = useState(null);
  const [evaluations, setEvaluations] = useState([]);
  const [evalsLoading, setEvalsLoading] = useState(false);
  const [error, setError] = useState(null);

  /** Carga los datos de dominio de todos los estudiantes para el tema activo. */
  const loadData = useCallback(async () => {
    if (!activeTopicId || students.length === 0) {
      setChartData([]);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const results = await Promise.all(
        students.map(async (student) => {
          const { level, average: avg } = await calculateDomainLevel(student.id, activeTopicId);
          return {
            id: student.id,
            name: student.nombreCompleto,
            numeroDeLista: student.numeroDeLista,
            average: avg,
            level,
          };
        })
      );
      results.sort((a, b) => a.numeroDeLista - b.numeroDeLista);
      setChartData(results);
    } catch (err) {
      console.error('Error al cargar datos de dominio:', err);
      setChartData([]);
      setError('Error al cargar los datos de dominio.');
    } finally {
      setLoading(false);
    }
  }, [activeTopicId, students]);

  /** Resetea la selección de estudiante. */
  const resetSelection = useCallback(() => {
    setSelectedStudent(null);
    setEvaluations([]);
  }, []);

  /** Maneja clic en un estudiante del gráfico para ver sus evaluaciones. */
  const handleStudentClick = useCallback(async (studentData) => {
    if (!activeTopicId) return;
    if (selectedStudent && selectedStudent.id === studentData.id) {
      setSelectedStudent(null);
      setEvaluations([]);
      return;
    }
    setSelectedStudent(studentData);
    setEvalsLoading(true);
    try {
      const [grades, evals] = await Promise.all([
        getGradesByStudentAndTopic(studentData.id, activeTopicId),
        getEvaluationsByTopic(activeTopicId),
      ]);
      const details = grades.map(grade => {
        const ev = evals.find(e => e.id === grade.evaluacionId);
        return {
          id: grade.id,
          evaluationName: ev ? ev.nombre : 'Evaluación',
          fecha: ev ? ev.fecha : grade.fechaRegistro,
          valor: grade.valor,
        };
      }).sort((a, b) => new Date(a.fecha) - new Date(b.fecha));
      setEvaluations(details);
    } catch {
      setEvaluations([]);
    } finally {
      setEvalsLoading(false);
    }
  }, [activeTopicId, selectedStudent]);

  return {
    chartData,
    loading,
    selectedStudent,
    evaluations,
    evalsLoading,
    error,
    loadData,
    resetSelection,
    handleStudentClick,
  };
}
