import { useState, useEffect, useCallback, useRef } from 'react';
import { db } from '../data/db.js';
import { getEvidencia, saveEvidencia } from '../services/evidenciaService.js';

/**
 * Hook para gestión de calificaciones en vista móvil por alumno.
 * Permite navegar entre alumnos (tarjetas), auto-guarda al cambiar,
 * y mantiene la tarjeta actual si el guardado falla.
 *
 * @param {string} evaluacionId - ID de la evaluación activa
 * @returns {{
 *   currentIndex: number,
 *   totalStudents: number,
 *   student: Object|null,
 *   grade: string|number,
 *   feedback: string,
 *   evidencia: Blob|null,
 *   next: Function,
 *   prev: Function,
 *   save: Function,
 *   saving: boolean,
 *   error: string|null
 * }}
 */
export function useMobileGrade(evaluacionId) {
  const [students, setStudents] = useState([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [grade, setGrade] = useState('');
  const [feedback, setFeedback] = useState('');
  const [evidencia, setEvidencia] = useState(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);

  // Ref to track if data has been modified (to avoid unnecessary saves)
  const calificacionIdRef = useRef(null);

  const totalStudents = students.length;
  const student = students[currentIndex] || null;

  /**
   * Carga los estudiantes del grupo asociado a la evaluación.
   */
  useEffect(() => {
    if (!evaluacionId) return;

    async function loadStudents() {
      try {
        // Obtener la evaluación para saber su tema
        const evaluacion = await db.evaluaciones.get(evaluacionId);
        if (!evaluacion) return;

        // Obtener el tema para saber su grupo
        const tema = await db.temas.get(evaluacion.temaId);
        if (!tema) return;

        // Obtener estudiantes activos del grupo, ordenados por número de lista
        const estudiantesGrupo = await db.estudiantes
          .where('grupoId')
          .equals(tema.grupoId)
          .and(s => s.activo !== false)
          .toArray();

        estudiantesGrupo.sort((a, b) => (a.numeroDeLista || 0) - (b.numeroDeLista || 0));
        setStudents(estudiantesGrupo);
      } catch {
        setError('Error al cargar los alumnos.');
      }
    }

    loadStudents();
  }, [evaluacionId]);

  /**
   * Carga la calificación existente del alumno actual cuando cambia el índice.
   */
  useEffect(() => {
    async function loadCalificacion() {
      if (!student || !evaluacionId) {
        calificacionIdRef.current = null;
        setGrade('');
        setFeedback('');
        setEvidencia(null);
        return;
      }

      try {
        // Buscar calificación existente para este alumno y evaluación
        const calificacion = await db.calificaciones
          .where('[evaluacionId+estudianteId]')
          .equals([evaluacionId, student.id])
          .first();

        if (calificacion) {
          setGrade(calificacion.valor !== undefined && calificacion.valor !== null ? calificacion.valor : '');
          setFeedback(calificacion.retroalimentacion || '');
          calificacionIdRef.current = calificacion.id;

          // Cargar evidencia asociada
          const blob = await getEvidencia(calificacion.id);
          setEvidencia(blob);
        } else {
          setGrade('');
          setFeedback('');
          setEvidencia(null);
          calificacionIdRef.current = null;
        }

        setError(null);
      } catch {
        setError('Error al cargar la calificación del alumno.');
      }
    }

    loadCalificacion();
  }, [student, evaluacionId, currentIndex]);

  /**
   * Guarda la calificación actual del alumno en la base de datos.
   * @returns {Promise<boolean>} true si se guardó correctamente, false si falló
   */
  const saveCurrentCard = useCallback(async () => {
    if (!student || !evaluacionId) return true;

    // Si no hay datos para guardar, no hacer nada
    if (grade === '' && !feedback && !evidencia) return true;

    setSaving(true);
    setError(null);

    try {
      const now = new Date().toISOString();

      // Buscar calificación existente
      const existing = await db.calificaciones
        .where('[evaluacionId+estudianteId]')
        .equals([evaluacionId, student.id])
        .first();

      // Obtener temaId de la evaluación
      const evaluacion = await db.evaluaciones.get(evaluacionId);
      const temaId = evaluacion ? evaluacion.temaId : null;

      const valor = grade === '' ? null : Number(grade);

      if (existing) {
        // Actualizar calificación existente
        const updates = {
          retroalimentacion: feedback || '',
          updatedAt: now,
          syncStatus: 'pending'
        };

        if (valor !== null && !isNaN(valor)) {
          updates.valor = valor;
        }

        await db.calificaciones.update(existing.id, updates);
        calificacionIdRef.current = existing.id;
      } else {
        // Crear nueva calificación solo si hay un valor numérico
        if (valor === null || isNaN(valor)) {
          // Si solo hay feedback, necesitamos crear un registro igualmente
          if (feedback) {
            const newId = crypto.randomUUID();
            await db.calificaciones.add({
              id: newId,
              estudianteId: student.id,
              evaluacionId,
              temaId,
              valor: 0,
              retroalimentacion: feedback || '',
              fechaRegistro: now,
              createdAt: now,
              updatedAt: now,
              syncStatus: 'pending'
            });
            calificacionIdRef.current = newId;
          }
        } else {
          const newId = crypto.randomUUID();
          await db.calificaciones.add({
            id: newId,
            estudianteId: student.id,
            evaluacionId,
            temaId,
            valor,
            retroalimentacion: feedback || '',
            fechaRegistro: now,
            createdAt: now,
            updatedAt: now,
            syncStatus: 'pending'
          });
          calificacionIdRef.current = newId;
        }
      }

      // Guardar evidencia si existe y hay calificacionId
      if (evidencia && calificacionIdRef.current) {
        // Verificar si ya hay evidencia guardada para esta calificación
        const existingEvidencia = await db.evidencias
          .where('calificacionId')
          .equals(calificacionIdRef.current)
          .first();

        if (!existingEvidencia) {
          await saveEvidencia(calificacionIdRef.current, evidencia);
        }
      }

      setSaving(false);
      return true;
    } catch {
      setSaving(false);
      setError('No se pudo guardar la calificación. Intente nuevamente.');
      return false;
    }
  }, [student, evaluacionId, grade, feedback, evidencia]);

  /**
   * Navega al siguiente alumno. Auto-guarda antes de mover.
   * Si el guardado falla, permanece en la tarjeta actual.
   */
  const next = useCallback(async () => {
    if (currentIndex >= totalStudents - 1) return;

    const saved = await saveCurrentCard();
    if (saved) {
      setCurrentIndex(prev => prev + 1);
    }
  }, [currentIndex, totalStudents, saveCurrentCard]);

  /**
   * Navega al alumno anterior. Auto-guarda antes de mover.
   * Si el guardado falla, permanece en la tarjeta actual.
   */
  const prev = useCallback(async () => {
    if (currentIndex <= 0) return;

    const saved = await saveCurrentCard();
    if (saved) {
      setCurrentIndex(prev => prev - 1);
    }
  }, [currentIndex, saveCurrentCard]);

  /**
   * Guardado explícito de la tarjeta actual.
   */
  const save = useCallback(async () => {
    await saveCurrentCard();
  }, [saveCurrentCard]);

  return {
    currentIndex,
    totalStudents,
    student,
    grade,
    setGrade,
    feedback,
    setFeedback,
    evidencia,
    setEvidencia,
    next,
    prev,
    save,
    saving,
    error
  };
}

export default useMobileGrade;
