import { useState, useEffect, useCallback } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import { Keyboard, Microphone, Camera, Table, Lightning } from '@phosphor-icons/react';
import { useAppContext } from '../context/AppContext.jsx';
import { useGroupContext } from '../context/GroupContext.jsx';
import {
  GradeBatchForm,
  GradeVoiceRecorder,
  GradeImageProcessor,
  GradeSpreadsheet,
  BulkGradeInput,
  ActivityCard,
  EvidenciaUpload,
  MobileGradeCard,
  MobileGradeNav,
} from '../components/grades';
import RubricaApplicator from '../components/rubricas/RubricaApplicator.jsx';
import {
  EmptyState,
  LoadingSpinner,
  Toast,
  ConfirmDialog,
  Modal,
} from '../components/common';
import {
  getGroups,
  getEvaluationsByTopic,
  getBatchGrades,
  addGrade,
  updateGrade,
  checkDuplicateGrade,
} from '../services';
import { obtenerRubricaPorId } from '../services/rubricaService.js';
import { useBAPStatus } from '../hooks/useBAPStatus.js';
import { useMobileGrade } from '../hooks/useMobileGrade.js';
import { db } from '../data/db.js';
import styles from './GradeRegistrationScreen.module.css';

const TABS = [
  { id: 'teclado', label: 'Teclado', icon: Keyboard },
  { id: 'masivo', label: 'Masivo', icon: Lightning },
  { id: 'voz', label: 'Voz', icon: Microphone },
  { id: 'imagen', label: 'Imagen', icon: Camera },
  { id: 'tabla', label: 'Tabla', icon: Table },
];

const TIPOS_EVALUACION = ['Proyecto', 'Participación', 'Tarea', 'Examen'];
const BIMESTRES = [1, 2, 3, 4, 5];

/**
 * Pantalla de registro de calificaciones con múltiples métodos de entrada.
 * Tabs: Teclado (batch form), Voz (voice recorder), Imagen (OCR), Tabla (spreadsheet).
 * Incluye vista de actividades (ActivityCards), evidencia y vista móvil responsiva.
 */
export default function GradeRegistrationScreen() {
  const { activeGroupId, setActiveGroupId } = useAppContext();
  const { students, topics } = useGroupContext();
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();

  // BAP status
  const estudianteIds = students.map(s => s.id);
  const bapMap = useBAPStatus(estudianteIds);

  // Active tab
  const [activeTab, setActiveTab] = useState('teclado');

  const [groups, setGroups] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedTopicId, setSelectedTopicId] = useState(() => searchParams.get('temaId') || '');
  const [selectedEvaluationId, setSelectedEvaluationId] = useState(() => searchParams.get('evaluacionId') || '');
  const [evaluations, setEvaluations] = useState([]);
  const [existingGrades, setExistingGrades] = useState([]);
  const [loadingEvaluations, setLoadingEvaluations] = useState(false);
  const [loadingGrades, setLoadingGrades] = useState(false);
  const [toast, setToast] = useState(null);

  // Rubrica state for rubrica-type evaluations
  const [rubricaData, setRubricaData] = useState(null);
  const [loadingRubrica, setLoadingRubrica] = useState(false);

  // Confirm dialog for duplicate grades
  const [confirmDialog, setConfirmDialog] = useState(null);

  // Responsive: detect mobile < 768px
  const [isMobile, setIsMobile] = useState(() => window.matchMedia('(max-width: 767px)').matches);

  useEffect(() => {
    const mql = window.matchMedia('(max-width: 767px)');
    const handler = (e) => setIsMobile(e.matches);
    mql.addEventListener('change', handler);
    return () => mql.removeEventListener('change', handler);
  }, []);

  // Mobile grade hook
  const mobileGrade = useMobileGrade(selectedEvaluationId);

  // Edit activity modal state
  const [editModalOpen, setEditModalOpen] = useState(false);
  const [editActivity, setEditActivity] = useState(null);
  const [editForm, setEditForm] = useState({ titulo: '', fechaEntrega: '', tipo: 'Tarea', bimestre: 1 });
  const [editError, setEditError] = useState('');
  const [editSaving, setEditSaving] = useState(false);

  // Evidencia state for keyboard tab
  const [evidenciaBlob, setEvidenciaBlob] = useState(null);
  const [evidenciaCompressing, setEvidenciaCompressing] = useState(false);
  const [evidenciaError, setEvidenciaError] = useState(null);

  // Load groups
  useEffect(() => {
    async function loadGroups() {
      try {
        const data = await getGroups();
        setGroups(data);
      } catch (error) {
        setToast({ message: 'Error al cargar los grupos', variant: 'error' });
      } finally {
        setLoading(false);
      }
    }
    loadGroups();
  }, []);

  // Load evaluations when topic changes
  const [isInitialLoad, setIsInitialLoad] = useState(true);

  useEffect(() => {
    if (!selectedTopicId) {
      setEvaluations([]);
      if (!isInitialLoad) setSelectedEvaluationId('');
      return;
    }

    async function loadEvaluations() {
      setLoadingEvaluations(true);
      try {
        const data = await getEvaluationsByTopic(selectedTopicId);
        setEvaluations(data);

        if (isInitialLoad) {
          const urlEvalId = searchParams.get('evaluacionId');
          if (urlEvalId && data.some(e => e.id === urlEvalId)) {
            setSelectedEvaluationId(urlEvalId);
          }
          if (searchParams.has('temaId') || searchParams.has('evaluacionId')) {
            searchParams.delete('evaluacionId');
            searchParams.delete('temaId');
            setSearchParams(searchParams, { replace: true });
          }
          setIsInitialLoad(false);
        } else {
          setSelectedEvaluationId('');
        }
      } catch (error) {
        setToast({ message: 'Error al cargar las evaluaciones', variant: 'error' });
      } finally {
        setLoadingEvaluations(false);
      }
    }
    loadEvaluations();
  }, [selectedTopicId]);

  // Load existing grades when evaluation is selected
  useEffect(() => {
    if (!activeGroupId || !selectedTopicId || !selectedEvaluationId) {
      setExistingGrades([]);
      return;
    }

    async function loadGrades() {
      setLoadingGrades(true);
      try {
        const data = await getBatchGrades(activeGroupId, selectedTopicId, selectedEvaluationId);
        setExistingGrades(data);
      } catch (error) {
        setToast({ message: 'Error al cargar calificaciones existentes', variant: 'error' });
      } finally {
        setLoadingGrades(false);
      }
    }
    loadGrades();
  }, [activeGroupId, selectedTopicId, selectedEvaluationId]);

  // Load rubrica data when a rubrica-type evaluation is selected
  useEffect(() => {
    if (!selectedEvaluationId) {
      setRubricaData(null);
      return;
    }

    const selectedEvaluation = evaluations.find(e => e.id === selectedEvaluationId);
    if (!selectedEvaluation || selectedEvaluation.tipoEvaluacion !== 'rubrica' || !selectedEvaluation.rubricaId) {
      setRubricaData(null);
      return;
    }

    let cancelled = false;
    async function loadRubrica() {
      setLoadingRubrica(true);
      try {
        const rubrica = await obtenerRubricaPorId(selectedEvaluation.rubricaId);
        if (!cancelled) {
          setRubricaData(rubrica);
        }
      } catch (error) {
        if (!cancelled) {
          setToast({ message: 'Error al cargar la rúbrica', variant: 'error' });
          setRubricaData(null);
        }
      } finally {
        if (!cancelled) {
          setLoadingRubrica(false);
        }
      }
    }
    loadRubrica();

    return () => { cancelled = true; };
  }, [selectedEvaluationId, evaluations]);

  // Reset topic when group changes
  const initialParamsUsed = useState(() => {
    return !!(searchParams.get('temaId') || searchParams.get('evaluacionId'));
  })[0];
  const [hasMounted, setHasMounted] = useState(false);

  useEffect(() => {
    if (!hasMounted) {
      setHasMounted(true);
      if (initialParamsUsed) return;
    }
    setSelectedTopicId('');
    setSelectedEvaluationId('');
    setEvaluations([]);
    setExistingGrades([]);
  }, [activeGroupId]);

  const handleGroupChange = useCallback((groupId) => {
    setActiveGroupId(groupId || null);
  }, [setActiveGroupId]);

  const handleTopicChange = useCallback((topicId) => {
    setSelectedTopicId(topicId);
  }, []);

  const handleEvaluationChange = useCallback((evalId) => {
    setSelectedEvaluationId(evalId);
  }, []);

  /**
   * Handles grade submission for a student (keyboard mode).
   */
  const handleGradeSubmit = useCallback(async (studentId, valor) => {
    const duplicate = await checkDuplicateGrade(studentId, selectedEvaluationId, selectedTopicId);

    if (duplicate) {
      return new Promise((resolve, reject) => {
        setConfirmDialog({
          studentId,
          valor,
          existingValue: duplicate.valor,
          existingId: duplicate.id,
          studentName: students.find(s => s.id === studentId)?.nombreCompleto || '',
          resolve,
          reject,
        });
      });
    }

    try {
      await addGrade({
        estudianteId: studentId,
        evaluacionId: selectedEvaluationId,
        temaId: selectedTopicId,
        valor,
      });
      setExistingGrades(prev => [...prev, { estudianteId: studentId, valor }]);
    } catch (error) {
      throw new Error(error.message || 'Error al guardar la calificación');
    }
  }, [selectedEvaluationId, selectedTopicId, students]);

  const handleConfirmReplace = useCallback(async () => {
    if (!confirmDialog) return;
    const { existingId, valor, studentId, resolve } = confirmDialog;

    try {
      await updateGrade(existingId, { valor });
      setExistingGrades(prev =>
        prev.map(g => g.estudianteId === studentId ? { ...g, valor } : g)
      );
      setConfirmDialog(null);
      resolve();
    } catch (error) {
      setToast({ message: error.message || 'Error al actualizar', variant: 'error' });
      setConfirmDialog(null);
      resolve();
    }
  }, [confirmDialog]);

  const handleCancelReplace = useCallback(() => {
    if (confirmDialog) {
      confirmDialog.reject(new Error('Reemplazo cancelado'));
      setConfirmDialog(null);
    }
  }, [confirmDialog]);

  /**
   * Handles voice-confirmed grade.
   */
  const handleVoiceGradeConfirmed = useCallback(async ({ student, grade }) => {
    if (!selectedEvaluationId || !selectedTopicId) {
      setToast({ message: 'Selecciona un tema y evaluación primero', variant: 'error' });
      return;
    }

    try {
      const duplicate = await checkDuplicateGrade(student.id, selectedEvaluationId, selectedTopicId);
      if (duplicate) {
        await updateGrade(duplicate.id, { valor: grade });
        setExistingGrades(prev =>
          prev.map(g => g.estudianteId === student.id ? { ...g, valor: grade } : g)
        );
      } else {
        await addGrade({
          estudianteId: student.id,
          evaluacionId: selectedEvaluationId,
          temaId: selectedTopicId,
          valor: grade,
        });
        setExistingGrades(prev => [...prev, { estudianteId: student.id, valor: grade }]);
      }
      setToast({ message: `${student.nombre}: ${grade} registrado`, variant: 'success' });
    } catch (error) {
      setToast({ message: error.message || 'Error al registrar por voz', variant: 'error' });
    }
  }, [selectedEvaluationId, selectedTopicId]);

  /**
   * Handles OCR-confirmed grades.
   */
  const handleOCRConfirm = useCallback(async (editedResults) => {
    if (!selectedEvaluationId || !selectedTopicId) {
      setToast({ message: 'Selecciona un tema y evaluación primero', variant: 'error' });
      return;
    }

    let saved = 0;
    let errors = 0;

    for (const result of editedResults) {
      if (!result.matchedStudentId || result.valor === null) continue;

      try {
        const duplicate = await checkDuplicateGrade(result.matchedStudentId, selectedEvaluationId, selectedTopicId);
        if (duplicate) {
          await updateGrade(duplicate.id, { valor: result.valor });
        } else {
          await addGrade({
            estudianteId: result.matchedStudentId,
            evaluacionId: selectedEvaluationId,
            temaId: selectedTopicId,
            valor: result.valor,
          });
        }
        saved++;
      } catch {
        errors++;
      }
    }

    // Reload grades
    if (saved > 0) {
      const data = await getBatchGrades(activeGroupId, selectedTopicId, selectedEvaluationId);
      setExistingGrades(data);
    }

    setToast({
      message: `${saved} calificación${saved !== 1 ? 'es' : ''} registrada${saved !== 1 ? 's' : ''}${errors > 0 ? `, ${errors} error${errors !== 1 ? 'es' : ''}` : ''}`,
      variant: errors > 0 ? 'warning' : 'success',
    });
  }, [selectedEvaluationId, selectedTopicId, activeGroupId]);

  /**
   * Handle clicking on an ActivityCard - selects that evaluation.
   */
  const handleActivityClick = useCallback((activity) => {
    // Find the evaluation matching this activity and select it
    const ev = evaluations.find(e => e.id === activity.id);
    if (ev) {
      setSelectedEvaluationId(ev.id);
    }
  }, [evaluations]);

  /**
   * Handle edit button on ActivityCard - opens edit modal.
   */
  const handleActivityEdit = useCallback((activity) => {
    setEditActivity(activity);
    setEditForm({
      titulo: activity.titulo || '',
      fechaEntrega: activity.fechaEntrega || '',
      tipo: activity.tipo || 'Tarea',
      bimestre: activity.bimestre || 1,
    });
    setEditError('');
    setEditModalOpen(true);
  }, []);

  /**
   * Save edited activity to the database.
   */
  const handleEditSave = useCallback(async () => {
    // Validate title
    if (!editForm.titulo.trim()) {
      setEditError('El título es obligatorio');
      return;
    }
    if (editForm.titulo.length > 100) {
      setEditError('El título no puede exceder 100 caracteres');
      return;
    }

    setEditSaving(true);
    setEditError('');

    try {
      await db.evaluaciones.update(editActivity.id, {
        nombre: editForm.titulo.trim(),
        fechaEntrega: editForm.fechaEntrega || null,
        tipo: editForm.tipo,
        bimestre: Number(editForm.bimestre),
        updatedAt: new Date().toISOString(),
      });

      // Refresh evaluations list
      if (selectedTopicId) {
        const data = await getEvaluationsByTopic(selectedTopicId);
        setEvaluations(data);
      }

      setEditModalOpen(false);
      setEditActivity(null);
      setToast({ message: 'Actividad actualizada correctamente', variant: 'success' });
    } catch (error) {
      setEditError(error.message || 'Error al guardar los cambios');
    } finally {
      setEditSaving(false);
    }
  }, [editForm, editActivity, selectedTopicId]);

  /**
   * Handle evidencia upload in keyboard tab.
   */
  const handleEvidenciaUpload = useCallback((calificacionId, file) => {
    setEvidenciaCompressing(false);
    setEvidenciaError(null);
    setEvidenciaBlob(file);
  }, []);

  if (loading) {
    return (
      <div className={styles.screen}>
        <LoadingSpinner label="Cargando..." />
      </div>
    );
  }

  const isFormReady = activeGroupId && selectedTopicId && selectedEvaluationId;
  const showFilters = activeTab !== 'tabla';

  // Build activity cards data sorted by fechaEntrega descending
  const activityCards = evaluations
    .map(ev => ({
      id: ev.id,
      titulo: ev.nombre || ev.titulo || '',
      fechaEntrega: ev.fechaEntrega || ev.fecha || '',
      grupo: groups.find(g => g.id === activeGroupId)?.nombre || '',
      materia: topics.find(t => t.id === selectedTopicId)?.nombre || '',
      bimestre: ev.bimestre || '',
      tipo: ev.tipo || '',
      alumnosCalificados: existingGrades.filter(g => g.evaluacionId === ev.id).length || 0,
      totalAlumnos: students.length,
    }))
    .sort((a, b) => {
      if (!a.fechaEntrega && !b.fechaEntrega) return 0;
      if (!a.fechaEntrega) return 1;
      if (!b.fechaEntrega) return -1;
      return new Date(b.fechaEntrega) - new Date(a.fechaEntrega);
    });

  // Mobile view: show MobileGradeCard + MobileGradeNav when evaluation is selected
  if (isMobile && selectedEvaluationId && mobileGrade.student) {
    return (
      <div className={styles.screen}>
        <header className={styles.header}>
          <div className={styles.titleRow}>
            <Keyboard size={28} weight="regular" className={styles.titleIcon} />
            <h1 className={styles.title}>Registro de Calificaciones</h1>
          </div>
        </header>

        <MobileGradeNav
          currentIndex={mobileGrade.currentIndex}
          total={mobileGrade.totalStudents}
          onPrev={mobileGrade.prev}
          onNext={mobileGrade.next}
        >
          <MobileGradeCard
            studentName={mobileGrade.student.nombreCompleto}
            listNumber={mobileGrade.student.numeroDeLista || mobileGrade.currentIndex + 1}
            grade={mobileGrade.grade}
            feedback={mobileGrade.feedback}
            calificacionId={selectedEvaluationId + '-' + mobileGrade.student.id}
            existingBlob={mobileGrade.evidencia}
            compressing={false}
            uploadError={null}
            onGradeChange={mobileGrade.setGrade}
            onFeedbackChange={mobileGrade.setFeedback}
            onEvidenceUpload={(id, file) => mobileGrade.setEvidencia(file)}
          />
        </MobileGradeNav>

        {mobileGrade.error && (
          <Toast message={mobileGrade.error} variant="error" onDismiss={() => {}} />
        )}

        <button
          type="button"
          className={styles.mobileBackButton}
          onClick={() => setSelectedEvaluationId('')}
        >
          ← Volver a actividades
        </button>

        {toast && (
          <Toast message={toast.message} variant={toast.variant} onDismiss={() => setToast(null)} />
        )}
      </div>
    );
  }

  return (
    <div className={styles.screen}>
      <header className={styles.header}>
        <div className={styles.titleRow}>
          <Keyboard size={28} weight="regular" className={styles.titleIcon} />
          <h1 className={styles.title}>Registro de Calificaciones</h1>
        </div>
      </header>

      {/* Tabs */}
      <div className={styles.tabBar} role="tablist" aria-label="Método de registro">
        {TABS.map(tab => {
          const Icon = tab.icon;
          return (
            <button
              key={tab.id}
              role="tab"
              aria-selected={activeTab === tab.id}
              className={`${styles.tab} ${activeTab === tab.id ? styles.tabActive : ''}`}
              onClick={() => setActiveTab(tab.id)}
            >
              <Icon size={20} weight={activeTab === tab.id ? 'bold' : 'regular'} />
              <span className={styles.tabLabel}>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* Filters (hidden for tabla tab) */}
      {showFilters && (
        <section className={styles.selectors}>
          {/* Grupo */}
          <div className={styles.filterGroup}>
            <span className={styles.filterLabel}>Grupo</span>
            <div className={styles.filterPills}>
              {groups.map((group) => (
                <button
                  key={group.id}
                  type="button"
                  className={`${styles.filterPill} ${group.id === activeGroupId ? styles.filterPillActive : ''}`}
                  onClick={() => handleGroupChange(group.id)}
                  aria-pressed={group.id === activeGroupId}
                >
                  {group.nombre}
                </button>
              ))}
            </div>
          </div>

          {/* Tema */}
          {activeGroupId && topics.length > 0 && (
            <div className={styles.filterGroup}>
              <span className={styles.filterLabel}>Tema</span>
              <div className={styles.filterPills}>
                {topics.map((topic) => (
                  <button
                    key={topic.id}
                    type="button"
                    className={`${styles.filterPill} ${topic.id === selectedTopicId ? styles.filterPillActive : ''}`}
                    onClick={() => handleTopicChange(topic.id)}
                    aria-pressed={topic.id === selectedTopicId}
                  >
                    {topic.nombre}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Evaluación */}
          {selectedTopicId && evaluations.length > 0 && (
            <div className={styles.filterGroup}>
              <span className={styles.filterLabel}>Evaluación</span>
              <div className={styles.filterPills}>
                {evaluations.map((ev) => (
                  <button
                    key={ev.id}
                    type="button"
                    className={`${styles.filterPill} ${ev.id === selectedEvaluationId ? styles.filterPillActive : ''}`}
                    onClick={() => handleEvaluationChange(ev.id)}
                    aria-pressed={ev.id === selectedEvaluationId}
                  >
                    {ev.nombre}
                  </button>
                ))}
              </div>
            </div>
          )}
        </section>
      )}

      {/* Activities View - shows evaluations as ActivityCards */}
      {showFilters && selectedTopicId && evaluations.length > 0 && (
        <section className={styles.activitiesSection}>
          <h2 className={styles.activitiesTitle}>Actividades</h2>
          <div className={styles.activitiesGrid}>
            {activityCards.map(activity => (
              <ActivityCard
                key={activity.id}
                activity={activity}
                onClick={handleActivityClick}
                onEdit={handleActivityEdit}
              />
            ))}
          </div>
        </section>
      )}

      {/* Tab content */}
      <section className={styles.formSection}>
        {/* === Tab: Tabla (spreadsheet) === */}
        {activeTab === 'tabla' && (
          <GradeSpreadsheet groupId={activeGroupId} topics={topics} />
        )}

        {/* === Tab: Masivo (registro rápido) === */}
        {activeTab === 'masivo' && (
          <BulkGradeInput
            students={students}
            evaluationId={selectedEvaluationId}
            topicId={selectedTopicId}
            existingGrades={existingGrades}
            onSaveComplete={() => setToast({ message: 'Calificaciones guardadas exitosamente', variant: 'success' })}
          />
        )}

        {/* === Tab: Teclado === */}
        {activeTab === 'teclado' && (
          <>
            {!activeGroupId && (
              <EmptyState
                icon={Keyboard}
                title="Selecciona un grupo"
                message="Elige un grupo para comenzar a registrar calificaciones."
              />
            )}

            {activeGroupId && !selectedTopicId && topics.length === 0 && (
              <EmptyState
                icon={Keyboard}
                title="Sin temas"
                message="Este grupo no tiene temas configurados. Agrega temas desde la gestión de temas."
              />
            )}

            {activeGroupId && !selectedTopicId && topics.length > 0 && (
              <EmptyState
                icon={Keyboard}
                title="Selecciona un tema"
                message="Elige un tema y una evaluación para registrar calificaciones."
              />
            )}

            {activeGroupId && selectedTopicId && !selectedEvaluationId && evaluations.length === 0 && !loadingEvaluations && (
              <EmptyState
                icon={Keyboard}
                title="Sin evaluaciones"
                message="Este tema no tiene evaluaciones configuradas."
              />
            )}

            {activeGroupId && selectedTopicId && !selectedEvaluationId && evaluations.length > 0 && (
              <EmptyState
                icon={Keyboard}
                title="Selecciona una evaluación"
                message="Elige una evaluación para registrar calificaciones."
              />
            )}

            {isFormReady && loadingGrades && (
              <LoadingSpinner label="Cargando calificaciones..." />
            )}

            {isFormReady && !loadingGrades && loadingRubrica && (
              <LoadingSpinner label="Cargando rúbrica..." />
            )}

            {isFormReady && !loadingGrades && !loadingRubrica && (() => {
              const selectedEvaluation = evaluations.find(e => e.id === selectedEvaluationId);
              const isRubricaType = selectedEvaluation?.tipoEvaluacion === 'rubrica' && rubricaData;

              if (isRubricaType) {
                return (
                  <RubricaApplicator
                    rubrica={rubricaData}
                    estudiantes={students}
                    evaluacionId={selectedEvaluationId}
                    onCalificacionGuardada={() => {
                      getBatchGrades(activeGroupId, selectedTopicId, selectedEvaluationId)
                        .then(data => setExistingGrades(data))
                        .catch(() => {});
                    }}
                    onError={(error) => {
                      setToast({ message: error?.message || 'Error al guardar la calificación', variant: 'error' });
                    }}
                  />
                );
              }

              return (
                <div className={styles.keyboardSection}>
                  <GradeBatchForm
                    students={students}
                    existingGrades={existingGrades}
                    onGradeSubmit={handleGradeSubmit}
                    disabled={false}
                    bapMap={bapMap}
                    onBAPClick={(estudianteId) => navigate(`/bap/${estudianteId}`)}
                  />
                  <div className={styles.evidenciaSection}>
                    <EvidenciaUpload
                      calificacionId={selectedEvaluationId}
                      existingBlob={evidenciaBlob}
                      onUpload={handleEvidenciaUpload}
                      compressing={evidenciaCompressing}
                      error={evidenciaError}
                    />
                  </div>
                </div>
              );
            })()}
          </>
        )}

        {/* === Tab: Voz === */}
        {activeTab === 'voz' && (
          <>
            {!isFormReady ? (
              <EmptyState
                icon={Microphone}
                title="Selecciona grupo, tema y evaluación"
                message="Debes seleccionar un grupo, tema y evaluación antes de usar el registro por voz."
              />
            ) : (
              <div className={styles.voiceContainer}>
                <GradeVoiceRecorder
                  students={students.map(s => ({ id: s.id, nombre: s.nombreCompleto }))}
                  onGradeConfirmed={handleVoiceGradeConfirmed}
                />
                <div className={styles.voiceInfo}>
                  <p>Di el nombre del estudiante seguido de la calificación.</p>
                  <p><strong>Ejemplo:</strong> &quot;Juan Pérez ocho&quot;</p>
                </div>
              </div>
            )}
          </>
        )}

        {/* === Tab: Imagen === */}
        {activeTab === 'imagen' && (
          <>
            {!isFormReady ? (
              <EmptyState
                icon={Camera}
                title="Selecciona grupo, tema y evaluación"
                message="Debes seleccionar un grupo, tema y evaluación antes de usar el registro por imagen."
              />
            ) : (
              <GradeImageProcessor
                students={students}
                onConfirm={handleOCRConfirm}
                onCancel={() => {}}
              />
            )}
          </>
        )}
      </section>

      {/* Edit Activity Modal */}
      <Modal
        isOpen={editModalOpen}
        onClose={() => setEditModalOpen(false)}
        title="Editar Actividad"
        footer={
          <div className={styles.editModalFooter}>
            <button
              type="button"
              className={styles.editCancelButton}
              onClick={() => setEditModalOpen(false)}
              disabled={editSaving}
            >
              Cancelar
            </button>
            <button
              type="button"
              className={styles.editSaveButton}
              onClick={handleEditSave}
              disabled={editSaving}
            >
              {editSaving ? 'Guardando...' : 'Guardar'}
            </button>
          </div>
        }
      >
        <div className={styles.editForm}>
          <div className={styles.editField}>
            <label htmlFor="edit-titulo" className={styles.editLabel}>
              Título <span className={styles.required}>*</span>
            </label>
            <input
              id="edit-titulo"
              type="text"
              maxLength={100}
              value={editForm.titulo}
              onChange={(e) => setEditForm(prev => ({ ...prev, titulo: e.target.value }))}
              className={styles.editInput}
              placeholder="Título de la actividad"
            />
            <span className={styles.editCharCount}>
              {editForm.titulo.length}/100
            </span>
          </div>

          <div className={styles.editField}>
            <label htmlFor="edit-fecha" className={styles.editLabel}>
              Fecha de entrega
            </label>
            <input
              id="edit-fecha"
              type="date"
              value={editForm.fechaEntrega}
              onChange={(e) => setEditForm(prev => ({ ...prev, fechaEntrega: e.target.value }))}
              className={styles.editInput}
            />
          </div>

          <div className={styles.editField}>
            <label htmlFor="edit-tipo" className={styles.editLabel}>
              Tipo
            </label>
            <select
              id="edit-tipo"
              value={editForm.tipo}
              onChange={(e) => setEditForm(prev => ({ ...prev, tipo: e.target.value }))}
              className={styles.editInput}
            >
              {TIPOS_EVALUACION.map(tipo => (
                <option key={tipo} value={tipo}>{tipo}</option>
              ))}
            </select>
          </div>

          <div className={styles.editField}>
            <label htmlFor="edit-bimestre" className={styles.editLabel}>
              Bimestre
            </label>
            <select
              id="edit-bimestre"
              value={editForm.bimestre}
              onChange={(e) => setEditForm(prev => ({ ...prev, bimestre: Number(e.target.value) }))}
              className={styles.editInput}
            >
              {BIMESTRES.map(b => (
                <option key={b} value={b}>Bimestre {b}</option>
              ))}
            </select>
          </div>

          {editError && (
            <p className={styles.editErrorMsg} role="alert">{editError}</p>
          )}
        </div>
      </Modal>

      {/* Confirm dialog for grade replacement */}
      <ConfirmDialog
        isOpen={!!confirmDialog}
        onClose={handleCancelReplace}
        onConfirm={handleConfirmReplace}
        title="Reemplazar calificación"
        message={
          confirmDialog ? (
            <span>
              <strong>{confirmDialog.studentName}</strong> ya tiene una
              calificación de <strong>{confirmDialog.existingValue}</strong> en
              esta evaluación.
              <br /><br />
              ¿Deseas reemplazarla con <strong>{confirmDialog.valor}</strong>?
            </span>
          ) : ''
        }
        confirmText="Reemplazar"
        cancelText="Cancelar"
        variant="primary"
      />

      {/* Toast notifications */}
      {toast && (
        <Toast
          message={toast.message}
          variant={toast.variant}
          onDismiss={() => setToast(null)}
        />
      )}
    </div>
  );
}
