import { useState, useMemo, useCallback, useEffect } from 'react';
import {
  Microphone,
  Camera,
  Lightning,
  ListChecks,
  Plus,
} from '@phosphor-icons/react';
import { useCalificacionesSpreadsheet } from '../hooks/useCalificacionesSpreadsheet.js';
import { useKeyboardNavigation } from '../hooks/useKeyboardNavigation.js';
import { useCreateEvaluation } from '../hooks/useCreateEvaluation.js';
import { useGroupContext } from '../context/GroupContext.jsx';
import { useAppContext } from '../context/AppContext.jsx';
import CalificacionesFilters from '../components/grades/CalificacionesFilters';
import CalificacionesSortControls from '../components/grades/CalificacionesSortControls';
import CalificacionesTable from '../components/grades/CalificacionesTable';
import ExportPDFButton from '../components/grades/ExportPDFButton';
import { GradeVoiceRecorder, GradeImageProcessor, BulkGradeInput } from '../components/grades';
import { EvaluationForm } from '../components/topics';
import { LoadingSpinner, EmptyState, Modal, Toast } from '../components/common';
import {
  getEvaluationsByTopic,
  getBatchGrades,
  addGrade,
  updateGrade,
  checkDuplicateGrade,
} from '../services';
import styles from './CalificacionesScreen.module.css';

/**
 * Pantalla unificada de calificaciones.
 * Vista principal: spreadsheet con filtros, semáforo y exportación PDF.
 * Métodos de captura alternativos: voz, OCR e ingreso masivo (accesibles desde toolbar).
 * La creación de actividades usa el mismo EvaluationForm que "Mis Actividades",
 * garantizando consistencia de datos (auto-tema, asignatura, evento de calendario).
 */
export default function CalificacionesScreen() {
  const { students, topics } = useGroupContext();
  const { activeGroupId } = useAppContext();

  const {
    students: spreadsheetStudents,
    evaluations,
    gradesMap,
    loading,
    filters,
    setFilter,
    sortConfig,
    setSortConfig,
    umbrales,
    saveGrade,
    savingCellKey,
    gruposOptions,
    periodosOptions,
    asignaturasOptions,
    areasOptions,
    temasOptions,
  } = useCalificacionesSpreadsheet();

  // Captura rápida siempre activa (celdas responden a single-click)
  const quickCapture = true;

  // Hook de navegación por teclado
  const {
    focusedCell,
    handleCellKeyDown,
    handleCellSaved,
    columnComplete,
  } = useKeyboardNavigation({ students: spreadsheetStudents, evaluations, gradesMap, quickCapture });

  // Wrapper de saveGrade que también avanza el foco tras guardar
  const handleSaveGradeWithNav = useCallback((studentId, evaluationId, temaId, value) => {
    saveGrade(studentId, evaluationId, temaId, value);
    const rowIndex = spreadsheetStudents.findIndex((s) => s.id === studentId);
    const colIndex = evaluations.findIndex((e) => e.id === evaluationId);
    if (rowIndex !== -1 && colIndex !== -1) {
      handleCellSaved(rowIndex, colIndex);
    }
  }, [saveGrade, spreadsheetStudents, evaluations, handleCellSaved]);

  /** Construye metadata para el encabezado del PDF desde los filtros activos */
  const pdfMetadata = useMemo(() => {
    const grupoOption = gruposOptions.find((g) => g.id === filters.grupoId);
    const periodoOption = periodosOptions.find((p) => p.id === filters.periodoId);
    const asignaturaOption = asignaturasOptions.find((a) => a.id === filters.asignaturaId);

    const today = new Date();
    const fecha = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;

    return {
      grupo: grupoOption?.nombre || grupoOption?.name || '',
      periodo: periodoOption?.nombre || periodoOption?.name || undefined,
      asignatura: asignaturaOption?.nombre || asignaturaOption?.name || undefined,
      fecha,
    };
  }, [filters.grupoId, filters.periodoId, filters.asignaturaId, gruposOptions, periodosOptions, asignaturasOptions]);

  // ─── Toast global ────────────────────────────────────────────────────────────
  const [toast, setToast] = useState(null);

  // ─── Modal: Nueva actividad (EvaluationForm) ─────────────────────────────────
  const [showEvalModal, setShowEvalModal] = useState(false);

  // Pre-llenado desde los filtros activos del spreadsheet:
  // asignaturaId → asignatura ya seleccionada por el maestro
  // periodoId    → evita que la evaluación quede fuera del periodo visible
  // areaId       → área de evaluación ya seleccionada (Examen, Tarea, etc.)
  const evalInitialData = useMemo(() => {
    const data = {};
    if (filters.asignaturaId) data.asignaturaId    = String(filters.asignaturaId);
    if (filters.periodoId)    data.periodoId        = String(filters.periodoId);
    if (filters.areaId)       data.areaEvaluacionId = String(filters.areaId);
    return Object.keys(data).length > 0 ? data : null;
  }, [filters.asignaturaId, filters.periodoId, filters.areaId]);

  // Hook de creación unificado — misma lógica que "Mis Actividades"
  const { loading: evalLoading, submitEvaluation } = useCreateEvaluation();

  const handleEvalSubmit = useCallback(async (data) => {
    try {
      const result = await submitEvaluation(data, null);
      if (!result.ok) {
        setToast({ message: 'Selecciona un grupo primero', variant: 'error' });
        return;
      }

      setShowEvalModal(false);

      // Aplicar filtros para que la nueva evaluación aparezca de inmediato en la tabla.
      // 1. Sincronizar asignatura si el formulario eligió una distinta al filtro activo.
      if (result.asignaturaId && result.asignaturaId !== filters.asignaturaId) {
        setFilter('asignaturaId', String(result.asignaturaId));
      }
      // 2. Sincronizar área de evaluación si se seleccionó una en el formulario.
      if (data.areaEvaluacionId && data.areaEvaluacionId !== filters.areaId) {
        setFilter('areaId', String(data.areaEvaluacionId));
      }
      // 3. Hacer zoom al tema donde quedó guardada la evaluación.
      if (result.temaId) {
        setFilter('temaId', result.temaId);
      }

      setToast({ message: `"${data.nombre}" creada. Ya aparece en la tabla.`, variant: 'success' });
    } catch (err) {
      setToast({ message: err.message || 'Error al crear la actividad', variant: 'error' });
    }
  }, [submitEvaluation, filters.asignaturaId, filters.areaId, setFilter]);

  const handleCloseEvalModal = useCallback(() => setShowEvalModal(false), []);

  // ─── Estado para modales de captura alternativa ──────────────────────────────
  const [captureModal, setCaptureModal] = useState(null); // 'voz' | 'imagen' | 'masivo' | null

  // Estado para selección de tema/evaluación en modales de captura
  const [captureTopicId, setCaptureTopicId] = useState('');
  const [captureEvalId, setCaptureEvalId] = useState('');
  const [captureEvaluations, setCaptureEvaluations] = useState([]);
  const [captureExistingGrades, setCaptureExistingGrades] = useState([]);
  const [loadingCaptureEvals, setLoadingCaptureEvals] = useState(false);

  // Abrir modal de captura pre-llenando con el filtro de tema actual
  const openCaptureModal = useCallback((type) => {
    setCaptureModal(type);
    if (filters.temaId) {
      setCaptureTopicId(filters.temaId);
    }
  }, [filters.temaId]);

  // Cargar evaluaciones cuando se selecciona tema en modal de captura
  useEffect(() => {
    let cancelled = false;
    async function load() {
      if (!captureTopicId) {
        if (!cancelled) { setCaptureEvaluations([]); setCaptureEvalId(''); }
        return;
      }
      setLoadingCaptureEvals(true);
      try {
        const data = await getEvaluationsByTopic(captureTopicId);
        if (!cancelled) { setCaptureEvaluations(data); setCaptureEvalId(''); }
      } catch {
        if (!cancelled) setCaptureEvaluations([]);
      } finally {
        if (!cancelled) setLoadingCaptureEvals(false);
      }
    }
    load();
    return () => { cancelled = true; };
  }, [captureTopicId]);

  // Cargar calificaciones existentes cuando se selecciona evaluación en modal de captura
  useEffect(() => {
    let cancelled = false;
    async function load() {
      if (!activeGroupId || !captureTopicId || !captureEvalId) {
        if (!cancelled) setCaptureExistingGrades([]);
        return;
      }
      try {
        const data = await getBatchGrades(activeGroupId, captureTopicId, captureEvalId);
        if (!cancelled) setCaptureExistingGrades(data);
      } catch {
        if (!cancelled) setCaptureExistingGrades([]);
      }
    }
    load();
    return () => { cancelled = true; };
  }, [activeGroupId, captureTopicId, captureEvalId]);

  const isCaptureReady = activeGroupId && captureTopicId && captureEvalId;

  // ─── Handlers de captura por voz ─────────────────────────────────────────────
  const handleVoiceGradeConfirmed = useCallback(async ({ student, grade }) => {
    if (!captureEvalId || !captureTopicId) {
      setToast({ message: 'Selecciona un tema y evaluación primero', variant: 'error' });
      return;
    }
    try {
      const duplicate = await checkDuplicateGrade(student.id, captureEvalId, captureTopicId);
      if (duplicate) {
        await updateGrade(duplicate.id, { valor: grade });
      } else {
        await addGrade({
          estudianteId: student.id,
          evaluacionId: captureEvalId,
          temaId: captureTopicId,
          valor: grade,
        });
      }
      setToast({ message: `${student.nombre || student.nombreCompleto}: ${grade} registrado`, variant: 'success' });
    } catch (error) {
      setToast({ message: error.message || 'Error al registrar por voz', variant: 'error' });
    }
  }, [captureEvalId, captureTopicId]);

  // ─── Handlers de captura por OCR ─────────────────────────────────────────────
  const handleOCRConfirm = useCallback(async (editedResults) => {
    if (!captureEvalId || !captureTopicId) {
      setToast({ message: 'Selecciona un tema y evaluación primero', variant: 'error' });
      return;
    }
    let saved = 0;
    let errors = 0;
    for (const result of editedResults) {
      if (!result.matchedStudentId || result.valor === null) continue;
      try {
        const duplicate = await checkDuplicateGrade(result.matchedStudentId, captureEvalId, captureTopicId);
        if (duplicate) {
          await updateGrade(duplicate.id, { valor: result.valor });
        } else {
          await addGrade({
            estudianteId: result.matchedStudentId,
            evaluacionId: captureEvalId,
            temaId: captureTopicId,
            valor: result.valor,
          });
        }
        saved++;
      } catch {
        errors++;
      }
    }
    setToast({
      message: `${saved} calificación${saved !== 1 ? 'es' : ''} registrada${saved !== 1 ? 's' : ''}${errors > 0 ? `, ${errors} error${errors !== 1 ? 'es' : ''}` : ''}`,
      variant: errors > 0 ? 'warning' : 'success',
    });
    if (saved > 0) setCaptureModal(null);
  }, [captureEvalId, captureTopicId]);

  // Reset selección de captura al cerrar modal
  const handleCloseCaptureModal = useCallback(() => {
    setCaptureModal(null);
    setCaptureTopicId('');
    setCaptureEvalId('');
    setCaptureEvaluations([]);
    setCaptureExistingGrades([]);
  }, []);

  // ─── Selector de tema/evaluación dentro de los modales de captura ─────────────
  const renderCaptureSelectors = () => (
    <div className={styles.captureSelectors}>
      <div className={styles.captureField}>
        <label className={styles.captureLabel}>Tema</label>
        <select
          className={styles.captureSelect}
          value={captureTopicId}
          onChange={(e) => setCaptureTopicId(e.target.value)}
        >
          <option value="">Selecciona un tema</option>
          {topics.map((t) => (
            <option key={t.id} value={t.id}>{t.nombre}</option>
          ))}
        </select>
      </div>
      {captureTopicId && (
        <div className={styles.captureField}>
          <label className={styles.captureLabel}>Evaluación</label>
          {loadingCaptureEvals ? (
            <span className={styles.captureLoading}>Cargando...</span>
          ) : (
            <select
              className={styles.captureSelect}
              value={captureEvalId}
              onChange={(e) => setCaptureEvalId(e.target.value)}
            >
              <option value="">Selecciona una evaluación</option>
              {captureEvaluations.map((ev) => (
                <option key={ev.id} value={ev.id}>{ev.nombre}</option>
              ))}
            </select>
          )}
        </div>
      )}
    </div>
  );

  return (
    <div className={styles.screenContainer}>
      <h1 className={styles.title}>Calificaciones</h1>

      <CalificacionesFilters
        filters={filters}
        onFilterChange={setFilter}
        gruposOptions={gruposOptions}
        periodosOptions={periodosOptions}
        asignaturasOptions={asignaturasOptions}
        areasOptions={areasOptions}
      />

      <div className={styles.controlsBar}>
        <CalificacionesSortControls
          sortConfig={sortConfig}
          onSortChange={setSortConfig}
        />

        <ExportPDFButton
          students={spreadsheetStudents}
          evaluations={evaluations}
          gradesMap={gradesMap}
          umbrales={umbrales}
          metadata={pdfMetadata}
        />

        {/* Botones de captura alternativa */}
        <div className={styles.captureButtons}>
          <button
            type="button"
            className={styles.captureBtn}
            onClick={() => openCaptureModal('masivo')}
            title="Captura masiva"
            aria-label="Abrir captura masiva de calificaciones"
          >
            <Lightning size={18} weight="regular" />
            <span className={styles.captureBtnLabel}>Masivo</span>
          </button>
          <button
            type="button"
            className={styles.captureBtn}
            onClick={() => openCaptureModal('voz')}
            title="Captura por voz"
            aria-label="Abrir captura por voz de calificaciones"
          >
            <Microphone size={18} weight="regular" />
            <span className={styles.captureBtnLabel}>Voz</span>
          </button>
          <button
            type="button"
            className={styles.captureBtn}
            onClick={() => openCaptureModal('imagen')}
            title="Captura por imagen (OCR)"
            aria-label="Abrir captura por imagen de calificaciones"
          >
            <Camera size={18} weight="regular" />
            <span className={styles.captureBtnLabel}>Imagen</span>
          </button>
        </div>

        {/* Botón agregar actividad — abre el mismo EvaluationForm que "Mis Actividades" */}
        <button
          type="button"
          className={styles.addActivityBtn}
          onClick={() => setShowEvalModal(true)}
          aria-label="Agregar nueva actividad para calificar"
        >
          <Plus size={18} weight="bold" />
          <span className={styles.captureBtnLabel}>Actividad</span>
        </button>
      </div>

      <p className={styles.helpHint}>
        Toca cualquier celda para capturar. Usa Enter o Tab para avanzar al siguiente alumno.
      </p>

      {loading && (
        <div className={styles.loadingContainer}>
          <LoadingSpinner label="Cargando calificaciones..." />
        </div>
      )}

      {!loading && !filters.grupoId && (
        <div className={styles.emptyStateContainer}>
          <EmptyState
            icon={ListChecks}
            title="Sin grupo seleccionado"
            message="Selecciona un grupo para ver las calificaciones"
          />
        </div>
      )}

      {!loading && filters.grupoId && (
        <CalificacionesTable
          students={spreadsheetStudents}
          evaluations={evaluations}
          gradesMap={gradesMap}
          umbrales={umbrales}
          onSaveGrade={handleSaveGradeWithNav}
          savingCellKey={savingCellKey}
          onCellKeyDown={handleCellKeyDown}
          focusedCell={focusedCell}
          columnComplete={columnComplete}
        />
      )}

      {/* ─── CTAs post-captura ──────────────────────────────────────────────── */}
      {!loading && filters.grupoId && spreadsheetStudents.length > 0 && evaluations.length > 0 && (
        <div className={styles.postCaptureLinks}>
          <a href="/analisis" className={styles.postCaptureLink}>
            📊 Ver análisis del grupo
          </a>
          <a href="/mapa-calor" className={styles.postCaptureLink}>
            🗺️ Ver dominio por concepto
          </a>
          <a href="/reportes-padres" className={styles.postCaptureLink}>
            📝 Generar reportes para padres
          </a>
        </div>
      )}

      {/* ─── Modal: Nueva actividad ─────────────────────────────────────────── */}
      <Modal
        isOpen={showEvalModal}
        onClose={handleCloseEvalModal}
        title="Nueva actividad"
      >
        <EvaluationForm
          initialData={evalInitialData}
          onSubmit={handleEvalSubmit}
          onCancel={handleCloseEvalModal}
          loading={evalLoading}
        />
      </Modal>

      {/* ─── Modal: Captura Masiva ──────────────────────────────────────────── */}
      {captureModal === 'masivo' && (
        <Modal
          title="Captura masiva de calificaciones"
          onClose={handleCloseCaptureModal}
          size="large"
        >
          {renderCaptureSelectors()}
          {isCaptureReady ? (
            <BulkGradeInput
              students={students}
              evaluationId={captureEvalId}
              topicId={captureTopicId}
              existingGrades={captureExistingGrades}
              onSaveComplete={() => {
                setToast({ message: 'Calificaciones guardadas exitosamente', variant: 'success' });
                handleCloseCaptureModal();
              }}
            />
          ) : (
            <p className={styles.captureHint}>
              Selecciona un tema y una evaluación para capturar calificaciones.
            </p>
          )}
        </Modal>
      )}

      {/* ─── Modal: Captura por Voz ─────────────────────────────────────────── */}
      {captureModal === 'voz' && (
        <Modal
          title="Registro por voz"
          onClose={handleCloseCaptureModal}
          size="large"
        >
          {renderCaptureSelectors()}
          {isCaptureReady ? (
            <GradeVoiceRecorder
              students={students}
              onGradeConfirmed={handleVoiceGradeConfirmed}
            />
          ) : (
            <p className={styles.captureHint}>
              Selecciona un tema y una evaluación para registrar por voz.
            </p>
          )}
        </Modal>
      )}

      {/* ─── Modal: Captura por Imagen (OCR) ───────────────────────────────── */}
      {captureModal === 'imagen' && (
        <Modal
          title="Captura por imagen (OCR)"
          onClose={handleCloseCaptureModal}
          size="large"
        >
          {renderCaptureSelectors()}
          {isCaptureReady ? (
            <GradeImageProcessor
              students={students}
              onConfirm={handleOCRConfirm}
            />
          ) : (
            <p className={styles.captureHint}>
              Selecciona un tema y una evaluación para capturar por imagen.
            </p>
          )}
        </Modal>
      )}

      {/* Toast de feedback */}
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
