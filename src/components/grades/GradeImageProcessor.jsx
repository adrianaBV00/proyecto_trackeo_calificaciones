import { useState, useRef, useCallback } from 'react';
import PropTypes from 'prop-types';
import { Camera, UploadSimple, X } from '@phosphor-icons/react';
import { useImageOCR } from '../../hooks/useImageOCR.js';
import GradeEditableTable from './GradeEditableTable.jsx';
import styles from './GradeImageProcessor.module.css';

/**
 * Componente para registro de calificaciones por imagen/OCR.
 * Permite capturar foto o seleccionar archivo, procesa OCR
 * y presenta resultados en tabla editable.
 *
 * @param {{ students: Array, onConfirm: Function, onCancel: Function }} props
 */
export default function GradeImageProcessor({ students = [], onConfirm, onCancel }) {
  const [selectedFile, setSelectedFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState(null);
  const fileInputRef = useRef(null);
  const cameraInputRef = useRef(null);

  const { isProcessing, progress, results, error, processFile, clearResults } = useImageOCR({
    students,
    mode: 'grades',
  });

  /**
   * Maneja la selección de archivo desde el input.
   */
  const handleFileSelect = useCallback((event) => {
    const file = event.target.files?.[0];
    if (!file) return;

    setSelectedFile(file);
    clearResults();

    // Crear preview para imágenes
    if (file.type.startsWith('image/')) {
      const url = URL.createObjectURL(file);
      setPreviewUrl(url);
    } else {
      setPreviewUrl(null);
    }

    processFile(file);
  }, [processFile, clearResults]);

  /**
   * Abre el selector de archivos.
   */
  const handleSelectFile = useCallback(() => {
    fileInputRef.current?.click();
  }, []);

  /**
   * Abre la cámara del dispositivo.
   */
  const handleCameraCapture = useCallback(() => {
    cameraInputRef.current?.click();
  }, []);

  /**
   * Limpia la selección actual y resultados.
   */
  const handleClear = useCallback(() => {
    setSelectedFile(null);
    if (previewUrl) {
      URL.revokeObjectURL(previewUrl);
    }
    setPreviewUrl(null);
    clearResults();
    // Reset inputs
    if (fileInputRef.current) fileInputRef.current.value = '';
    if (cameraInputRef.current) cameraInputRef.current.value = '';
  }, [previewUrl, clearResults]);

  /**
   * Maneja la confirmación de datos editados.
   */
  const handleConfirm = useCallback((editedResults) => {
    if (onConfirm) {
      onConfirm(editedResults);
    }
  }, [onConfirm]);

  /**
   * Maneja la cancelación.
   */
  const handleCancel = useCallback(() => {
    handleClear();
    if (onCancel) {
      onCancel();
    }
  }, [handleClear, onCancel]);

  return (
    <div className={styles.container}>
      <h3 className={styles.title}>Registrar calificaciones por imagen</h3>

      {/* Área de carga de archivo */}
      {!selectedFile && !isProcessing && results.length === 0 && (
        <div className={styles.uploadArea}>
          <p className={styles.instructions}>
            Capture una foto de su lista de calificaciones o seleccione un archivo existente.
          </p>
          <p className={styles.formats}>
            Formatos aceptados: PNG, JPG (máx. 10MB) o PDF (máx. 5 páginas, 10MB)
          </p>

          <div className={styles.actions}>
            <button
              type="button"
              className={styles.uploadButton}
              onClick={handleCameraCapture}
              aria-label="Capturar foto con la cámara"
            >
              <Camera size={24} weight="regular" aria-hidden="true" />
              <span>Tomar foto</span>
            </button>

            <button
              type="button"
              className={styles.uploadButton}
              onClick={handleSelectFile}
              aria-label="Seleccionar archivo del dispositivo"
            >
              <UploadSimple size={24} weight="regular" aria-hidden="true" />
              <span>Seleccionar archivo</span>
            </button>
          </div>

          {/* Input oculto para cámara */}
          <input
            ref={cameraInputRef}
            type="file"
            accept="image/png,image/jpeg"
            capture="environment"
            onChange={handleFileSelect}
            className={styles.hiddenInput}
            aria-hidden="true"
            tabIndex={-1}
          />

          {/* Input oculto para archivo */}
          <input
            ref={fileInputRef}
            type="file"
            accept="image/png,image/jpeg,application/pdf"
            onChange={handleFileSelect}
            className={styles.hiddenInput}
            aria-hidden="true"
            tabIndex={-1}
          />
        </div>
      )}

      {/* Preview del archivo seleccionado */}
      {selectedFile && !results.length && (
        <div className={styles.fileInfo}>
          <span className={styles.fileName}>{selectedFile.name}</span>
          {!isProcessing && (
            <button
              type="button"
              className={styles.clearButton}
              onClick={handleClear}
              aria-label="Eliminar archivo seleccionado"
            >
              <X size={18} weight="bold" aria-hidden="true" />
            </button>
          )}
        </div>
      )}

      {/* Preview de la imagen */}
      {previewUrl && !results.length && (
        <div className={styles.previewContainer}>
          <img
            src={previewUrl}
            alt="Vista previa del documento"
            className={styles.preview}
          />
        </div>
      )}

      {/* Indicador de progreso */}
      {isProcessing && (
        <div className={styles.progressContainer} role="status" aria-live="polite">
          <p className={styles.progressText}>Procesando imagen...</p>
          <div className={styles.progressBar} aria-label={`Progreso: ${progress}%`}>
            <div
              className={styles.progressFill}
              style={{ width: `${progress}%` }}
            />
          </div>
          <span className={styles.progressPercent}>{progress}%</span>
        </div>
      )}

      {/* Error */}
      {error && (
        <div className={styles.errorContainer} role="alert">
          <p className={styles.errorText}>{error}</p>
          <button
            type="button"
            className={styles.retryButton}
            onClick={handleClear}
          >
            Intentar de nuevo
          </button>
        </div>
      )}

      {/* Tabla editable con resultados OCR */}
      {results.length > 0 && !isProcessing && (
        <GradeEditableTable
          results={results}
          students={students}
          onConfirm={handleConfirm}
          onCancel={handleCancel}
        />
      )}
    </div>
  );
}

GradeImageProcessor.propTypes = {
  students: PropTypes.arrayOf(
    PropTypes.shape({
      id: PropTypes.string.isRequired,
      nombreCompleto: PropTypes.string.isRequired,
    })
  ),
  onConfirm: PropTypes.func,
  onCancel: PropTypes.func,
};
