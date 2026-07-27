import { useState, useCallback, useMemo } from 'react';
import { ChatTeardropText, Copy, WhatsappLogo, FilePdf, Share, FileText, FloppyDisk } from '@phosphor-icons/react';
import { useGroupContext } from '../context';
import { Button, Toast, EmptyState, LoadingSpinner } from '../components/common';
import { FeedbackGenerator, FeedbackEditor, FeedbackHistory, PlantillaSelector } from '../components/feedback';
import { saveFeedback, shareFeedback } from '../services';
import { generateFeedbackPDF, downloadPDF } from '../services';
import { SHARE_METHODS } from '../data/constants.js';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../data/db.js';
import styles from './FeedbackScreen.module.css';

/**
 * Pantalla de retroalimentación personalizada.
 * Flujo: seleccionar estudiante → generar → editar → compartir.
 * Incluye historial con pestaña separada.
 */
export default function FeedbackScreen() {
  const { students, group, topics } = useGroupContext();

  const [selectedStudentId, setSelectedStudentId] = useState('');
  const [activeTab, setActiveTab] = useState('generar'); // 'generar' | 'historial'
  const [feedbackResult, setFeedbackResult] = useState(null);
  const [editedContent, setEditedContent] = useState('');
  const [sharing, setSharing] = useState(false);
  const [toast, setToast] = useState(null);
  const [showPlantillas, setShowPlantillas] = useState(false);
  const [savingPlantilla, setSavingPlantilla] = useState(false);

  // Consultar si el estudiante seleccionado tiene calificaciones
  const studentGrades = useLiveQuery(
    () => selectedStudentId
      ? db.calificaciones.where('estudianteId').equals(selectedStudentId).count()
      : 0,
    [selectedStudentId],
    0
  );

  const hasGrades = studentGrades > 0;

  const selectedStudent = useMemo(
    () => students.find((s) => s.id === selectedStudentId) || null,
    [students, selectedStudentId]
  );

  // Calcular variables para las plantillas
  const plantillaVariables = useMemo(() => {
    if (!selectedStudent) return {};
    return {
      nombre: selectedStudent.nombreCompleto || '',
      tema: topics?.[0]?.nombre || '',
      promedio: '',
      asistencia: '',
    };
  }, [selectedStudent, topics]);

  // Obtener promedio y asistencia del estudiante
  const studentStats = useLiveQuery(
    async () => {
      if (!selectedStudentId) return { promedio: '', asistencia: '' };
      const grades = await db.calificaciones
        .where('estudianteId').equals(selectedStudentId)
        .toArray();
      const promedio = grades.length > 0
        ? (grades.reduce((sum, g) => sum + (g.valor || 0), 0) / grades.length).toFixed(1)
        : '';
      const attendances = await db.asistencias
        .where('estudianteId').equals(selectedStudentId)
        .toArray();
      const total = attendances.length;
      const presentes = attendances.filter(a => a.estado === 'presente').length;
      const asistencia = total > 0 ? Math.round((presentes / total) * 100).toString() : '';
      return { promedio, asistencia };
    },
    [selectedStudentId],
    { promedio: '', asistencia: '' }
  );

  const templateVariables = useMemo(() => ({
    ...plantillaVariables,
    promedio: studentStats.promedio,
    asistencia: studentStats.asistencia,
  }), [plantillaVariables, studentStats]);

  function handleStudentChange(e) {
    setSelectedStudentId(e.target.value);
    setFeedbackResult(null);
    setEditedContent('');
  }

  const handleGenerated = useCallback((result) => {
    setFeedbackResult(result);
    setEditedContent(result.contenido);
  }, []);

  function handleContentChange(newContent) {
    setEditedContent(newContent);
  }

  function handlePlantillaSelect(textoResultante) {
    setFeedbackResult({ contenido: textoResultante });
    setEditedContent(textoResultante);
    setShowPlantillas(false);
  }

  async function handleGuardarComoPlantilla() {
    if (!editedContent.trim()) return;
    try {
      setSavingPlantilla(true);
      await db.plantillasPersonalizadas.add({
        titulo: editedContent.trim().substring(0, 40) + (editedContent.trim().length > 40 ? '...' : ''),
        contenido: editedContent.trim(),
        fechaCreacion: new Date().toISOString(),
      });
      setToast({ message: 'Plantilla guardada', variant: 'success' });
    } catch (err) {
      setToast({ message: 'Error al guardar plantilla', variant: 'error' });
    } finally {
      setSavingPlantilla(false);
    }
  }

  async function handleShare(method) {
    if (!selectedStudentId || !editedContent.trim()) return;

    try {
      setSharing(true);

      // Guardar retroalimentación
      const feedbackId = await saveFeedback({
        estudianteId: selectedStudentId,
        contenido: editedContent.trim(),
        metodoComparticion: method,
      });

      // Ejecutar acción de compartir
      if (method === SHARE_METHODS.PDF) {
        const pdfDoc = generateFeedbackPDF(
          selectedStudent,
          { contenido: editedContent, fortalezas: feedbackResult?.fortalezas, mejoras: feedbackResult?.mejoras }
        );
        const filename = `retroalimentacion_${selectedStudent?.nombreCompleto?.replace(/\s+/g, '_') || 'estudiante'}`;
        downloadPDF(pdfDoc, filename);
      } else {
        await shareFeedback(feedbackId, method);
      }

      const methodLabels = {
        [SHARE_METHODS.CLIPBOARD]: 'Copiado al portapapeles',
        [SHARE_METHODS.WHATSAPP]: 'Abierto en WhatsApp',
        [SHARE_METHODS.PDF]: 'PDF descargado',
      };

      setToast({ message: methodLabels[method] || 'Compartido', variant: 'success' });

      // Limpiar flujo para permitir nueva generación
      setFeedbackResult(null);
      setEditedContent('');
    } catch (err) {
      setToast({ message: err.message || 'Error al compartir', variant: 'error' });
    } finally {
      setSharing(false);
    }
  }

  if (!group) {
    return (
      <div className={styles.screen}>
        <EmptyState
          icon={ChatTeardropText}
          title="Selecciona un grupo"
          message="Selecciona un grupo activo para generar retroalimentación."
        />
      </div>
    );
  }

  return (
    <div className={styles.screen}>
      <header className={styles.header}>
        <h1 className={styles.title}>Retroalimentación</h1>
      </header>

      {/* Selector de estudiante */}
      <div className={styles.selector}>
        <label htmlFor="student-select" className={styles.selectLabel}>
          Estudiante
        </label>
        <select
          id="student-select"
          className={styles.select}
          value={selectedStudentId}
          onChange={handleStudentChange}
          aria-label="Seleccionar estudiante"
        >
          <option value="">Selecciona un estudiante</option>
          {students.map((student) => (
            <option key={student.id} value={student.id}>
              {student.numeroDeLista}. {student.nombreCompleto}
            </option>
          ))}
        </select>
      </div>

      {/* Tabs: Generar / Historial */}
      {selectedStudentId && (
        <nav className={styles.tabs} role="tablist" aria-label="Secciones de retroalimentación">
          <button
            role="tab"
            aria-selected={activeTab === 'generar'}
            className={`${styles.tab} ${activeTab === 'generar' ? styles.tabActive : ''}`}
            onClick={() => setActiveTab('generar')}
          >
            Generar
          </button>
          <button
            role="tab"
            aria-selected={activeTab === 'historial'}
            className={`${styles.tab} ${activeTab === 'historial' ? styles.tabActive : ''}`}
            onClick={() => setActiveTab('historial')}
          >
            Historial
          </button>
        </nav>
      )}

      {/* Tab: Generar */}
      {selectedStudentId && activeTab === 'generar' && (
        <div className={styles.content} role="tabpanel" aria-label="Panel generar retroalimentación">
          <div className={styles.generarActions}>
            <FeedbackGenerator
              studentId={selectedStudentId}
              hasGrades={hasGrades}
              onGenerated={handleGenerated}
            />
            <Button
              variant="secondary"
              icon={FileText}
              onClick={() => setShowPlantillas(!showPlantillas)}
              aria-expanded={showPlantillas}
              aria-controls="plantillas-panel"
            >
              {showPlantillas ? 'Ocultar plantillas' : 'Usar plantilla'}
            </Button>
          </div>

          {/* Panel de plantillas */}
          {showPlantillas && (
            <div id="plantillas-panel">
              <PlantillaSelector
                variables={templateVariables}
                onSelect={handlePlantillaSelect}
              />
            </div>
          )}

          {/* Editor visible cuando hay resultado generado */}
          {feedbackResult && (
            <>
              <FeedbackEditor
                initialContent={feedbackResult.contenido}
                onContentChange={handleContentChange}
              />

              {/* Botón guardar como plantilla */}
              <div className={styles.saveTemplate}>
                <Button
                  variant="ghost"
                  icon={FloppyDisk}
                  onClick={handleGuardarComoPlantilla}
                  disabled={savingPlantilla || !editedContent.trim()}
                >
                  {savingPlantilla ? 'Guardando...' : 'Guardar como plantilla'}
                </Button>
              </div>

              {/* Opciones de compartir */}
              <div className={styles.shareSection}>
                <h3 className={styles.shareTitle}>
                  <Share size={18} weight="regular" aria-hidden="true" />
                  Compartir
                </h3>
                <div className={styles.shareButtons}>
                  <Button
                    variant="secondary"
                    icon={Copy}
                    onClick={() => handleShare(SHARE_METHODS.CLIPBOARD)}
                    disabled={sharing || !editedContent.trim()}
                  >
                    Portapapeles
                  </Button>
                  <Button
                    variant="secondary"
                    icon={WhatsappLogo}
                    onClick={() => handleShare(SHARE_METHODS.WHATSAPP)}
                    disabled={sharing || !editedContent.trim()}
                  >
                    WhatsApp
                  </Button>
                  <Button
                    variant="secondary"
                    icon={FilePdf}
                    onClick={() => handleShare(SHARE_METHODS.PDF)}
                    disabled={sharing || !editedContent.trim()}
                  >
                    PDF
                  </Button>
                </div>
                {sharing && <LoadingSpinner label="Compartiendo..." />}
              </div>
            </>
          )}
        </div>
      )}

      {/* Tab: Historial */}
      {selectedStudentId && activeTab === 'historial' && (
        <div className={styles.content} role="tabpanel" aria-label="Panel historial">
          <FeedbackHistory studentId={selectedStudentId} />
        </div>
      )}

      {/* Toast */}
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
