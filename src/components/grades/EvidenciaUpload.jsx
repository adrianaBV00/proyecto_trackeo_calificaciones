import { useState, useRef, useEffect, useCallback } from 'react';
import PropTypes from 'prop-types';
import { Camera, ArrowsOut, X, SpinnerGap, WarningCircle } from '@phosphor-icons/react';
import styles from './EvidenciaUpload.module.css';

/**
 * Tipos de imagen aceptados para el input file.
 */
const ACCEPTED_TYPES = 'image/jpeg, image/png, image/heic';

/**
 * Componente para subir y visualizar evidencia fotográfica.
 * Muestra input de archivo (oculto, activado por botón), miniatura 80x80
 * con opción de ampliar, y estados de compresión/error.
 */
export default function EvidenciaUpload({
  calificacionId,
  existingBlob,
  onUpload,
  compressing = false,
  error = null,
}) {
  const [previewUrl, setPreviewUrl] = useState(null);
  const [enlarged, setEnlarged] = useState(false);
  const fileInputRef = useRef(null);

  // Generar URL de preview a partir del blob existente
  useEffect(() => {
    if (existingBlob) {
      const url = URL.createObjectURL(existingBlob);
      setPreviewUrl(url);
      return () => URL.revokeObjectURL(url);
    } else {
      setPreviewUrl(null);
    }
  }, [existingBlob]);

  const handleButtonClick = useCallback(() => {
    if (fileInputRef.current) {
      fileInputRef.current.click();
    }
  }, []);

  const handleFileChange = useCallback((e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    // Crear preview local inmediata
    const localUrl = URL.createObjectURL(file);
    setPreviewUrl((prev) => {
      if (prev && !existingBlob) {
        URL.revokeObjectURL(prev);
      }
      return localUrl;
    });

    // Notificar al padre
    if (onUpload) {
      onUpload(calificacionId, file);
    }

    // Reset input para permitir re-subir el mismo archivo
    e.target.value = '';
  }, [calificacionId, existingBlob, onUpload]);

  const handleEnlarge = useCallback(() => {
    setEnlarged(true);
  }, []);

  const handleCloseEnlarged = useCallback(() => {
    setEnlarged(false);
  }, []);

  const handleOverlayKeyDown = useCallback((e) => {
    if (e.key === 'Escape') {
      setEnlarged(false);
    }
  }, []);

  return (
    <div className={styles.container}>
      <input
        ref={fileInputRef}
        type="file"
        accept={ACCEPTED_TYPES}
        onChange={handleFileChange}
        disabled={compressing}
        className={styles.hiddenInput}
        aria-label="Seleccionar imagen de evidencia"
        tabIndex={-1}
      />

      <div className={styles.previewSection}>
        {previewUrl && (
          <img
            src={previewUrl}
            alt="Evidencia fotográfica"
            className={styles.thumbnail}
            width={80}
            height={80}
            onClick={handleEnlarge}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                handleEnlarge();
              }
            }}
            role="button"
            tabIndex={0}
            aria-label="Ampliar imagen de evidencia"
          />
        )}

        <div className={styles.actions}>
          <button
            type="button"
            className={styles.uploadButton}
            onClick={handleButtonClick}
            disabled={compressing}
            aria-label={previewUrl ? 'Cambiar imagen de evidencia' : 'Subir imagen de evidencia'}
          >
            <Camera size={18} />
            {previewUrl ? 'Cambiar imagen' : 'Subir evidencia'}
          </button>

          {previewUrl && (
            <button
              type="button"
              className={styles.enlargeButton}
              onClick={handleEnlarge}
              aria-label="Ampliar imagen"
            >
              <ArrowsOut size={18} />
              Ampliar
            </button>
          )}
        </div>
      </div>

      {compressing && (
        <span className={styles.compressingLabel} aria-live="polite">
          <SpinnerGap size={14} className={styles.spinner} />
          Comprimiendo imagen...
        </span>
      )}

      {error && (
        <span className={styles.errorMessage} role="alert">
          <WarningCircle size={14} weight="fill" aria-hidden="true" />
          {error}
        </span>
      )}

      {/* Overlay para imagen ampliada */}
      {enlarged && previewUrl && (
        <div
          className={styles.overlay}
          onClick={handleCloseEnlarged}
          onKeyDown={handleOverlayKeyDown}
          role="dialog"
          aria-modal="true"
          aria-label="Imagen de evidencia ampliada"
        >
          <button
            type="button"
            className={styles.closeButton}
            onClick={handleCloseEnlarged}
            aria-label="Cerrar imagen ampliada"
          >
            <X size={24} weight="bold" />
          </button>
          <img
            src={previewUrl}
            alt="Evidencia fotográfica ampliada"
            className={styles.overlayImage}
            onClick={(e) => e.stopPropagation()}
          />
        </div>
      )}
    </div>
  );
}

EvidenciaUpload.propTypes = {
  /** ID de la calificación a la que se asocia la evidencia */
  calificacionId: PropTypes.string.isRequired,
  /** Blob existente de una evidencia previamente guardada */
  existingBlob: PropTypes.instanceOf(Blob),
  /** Callback al seleccionar un archivo: (calificacionId, file) => void */
  onUpload: PropTypes.func,
  /** Indica si se está comprimiendo la imagen */
  compressing: PropTypes.bool,
  /** Mensaje de error de validación */
  error: PropTypes.string,
};
