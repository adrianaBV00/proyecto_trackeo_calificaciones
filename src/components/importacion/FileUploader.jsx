import { useState, useRef, useCallback } from 'react';
import PropTypes from 'prop-types';
import { UploadSimple, File, FileCsv, FilePdf, Warning } from '@phosphor-icons/react';
import { LIMITS_NUEVOS } from '../../data/constants';
import styles from './FileUploader.module.css';

const ACCEPTED_EXTENSIONS = ['.csv', '.pdf'];
const MAX_CSV_BYTES = LIMITS_NUEVOS.MAX_CSV_SIZE_MB * 1024 * 1024;
const MAX_PDF_BYTES = LIMITS_NUEVOS.MAX_PDF_IMPORT_SIZE_MB * 1024 * 1024;

/**
 * Componente de carga de archivos CSV/PDF con validación de tipo y tamaño.
 * Soporta drag & drop y clic para seleccionar archivo.
 */
export default function FileUploader({ onFileSelect, disabled }) {
  const [dragOver, setDragOver] = useState(false);
  const [error, setError] = useState(null);
  const [selectedFile, setSelectedFile] = useState(null);
  const inputRef = useRef(null);

  /**
   * Valida el tipo y tamaño del archivo.
   * @param {File} file
   * @returns {{ valid: boolean, error: string|null }}
   */
  function validateFile(file) {
    if (!file) {
      return { valid: false, error: 'No se seleccionó ningún archivo.' };
    }

    const extension = '.' + file.name.split('.').pop().toLowerCase();

    if (!ACCEPTED_EXTENSIONS.includes(extension)) {
      return {
        valid: false,
        error: `Formato no soportado. Solo se aceptan archivos .csv y .pdf.`,
      };
    }

    if (extension === '.csv' && file.size > MAX_CSV_BYTES) {
      return {
        valid: false,
        error: `El archivo CSV excede el límite de ${LIMITS_NUEVOS.MAX_CSV_SIZE_MB} MB.`,
      };
    }

    if (extension === '.pdf' && file.size > MAX_PDF_BYTES) {
      return {
        valid: false,
        error: `El archivo PDF excede el límite de ${LIMITS_NUEVOS.MAX_PDF_IMPORT_SIZE_MB} MB.`,
      };
    }

    return { valid: true, error: null };
  }

  function handleFile(file) {
    const { valid, error: validationError } = validateFile(file);

    if (!valid) {
      setError(validationError);
      setSelectedFile(null);
      return;
    }

    setError(null);
    setSelectedFile(file);
    onFileSelect(file);
  }

  function handleInputChange(e) {
    const file = e.target.files?.[0];
    if (file) {
      handleFile(file);
    }
    // Reset input para permitir seleccionar el mismo archivo de nuevo
    e.target.value = '';
  }

  function handleClick() {
    if (!disabled) {
      inputRef.current?.click();
    }
  }

  const handleDragOver = useCallback((e) => {
    e.preventDefault();
    e.stopPropagation();
    if (!disabled) {
      setDragOver(true);
    }
  }, [disabled]);

  const handleDragLeave = useCallback((e) => {
    e.preventDefault();
    e.stopPropagation();
    setDragOver(false);
  }, []);

  const handleDrop = useCallback((e) => {
    e.preventDefault();
    e.stopPropagation();
    setDragOver(false);

    if (disabled) return;

    const file = e.dataTransfer.files?.[0];
    if (file) {
      const { valid, error: validationError } = validateFile(file);

      if (!valid) {
        setError(validationError);
        setSelectedFile(null);
        return;
      }

      setError(null);
      setSelectedFile(file);
      onFileSelect(file);
    }
  }, [disabled, onFileSelect]);

  function getFileIcon() {
    if (!selectedFile) return <UploadSimple size={40} weight="regular" />;
    const ext = selectedFile.name.split('.').pop().toLowerCase();
    if (ext === 'csv') return <FileCsv size={40} weight="regular" />;
    if (ext === 'pdf') return <FilePdf size={40} weight="regular" />;
    return <File size={40} weight="regular" />;
  }

  function formatFileSize(bytes) {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  }

  const dropzoneClasses = [
    styles.dropzone,
    dragOver ? styles.dropzoneDragOver : '',
    error ? styles.dropzoneError : '',
    disabled ? styles.dropzoneDisabled : '',
    selectedFile ? styles.dropzoneHasFile : '',
  ].filter(Boolean).join(' ');

  return (
    <div className={styles.container}>
      <div
        className={dropzoneClasses}
        onClick={handleClick}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        role="button"
        tabIndex={disabled ? -1 : 0}
        aria-label="Subir archivo CSV o PDF"
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            handleClick();
          }
        }}
      >
        <input
          ref={inputRef}
          type="file"
          accept=".csv,.pdf"
          onChange={handleInputChange}
          className={styles.hiddenInput}
          disabled={disabled}
          aria-hidden="true"
          tabIndex={-1}
        />

        <div className={styles.iconWrapper}>
          {getFileIcon()}
        </div>

        {selectedFile ? (
          <div className={styles.fileInfo}>
            <span className={styles.fileName}>{selectedFile.name}</span>
            <span className={styles.fileSize}>{formatFileSize(selectedFile.size)}</span>
          </div>
        ) : (
          <div className={styles.instructions}>
            <p className={styles.instructionsPrimary}>
              Arrastra tu archivo aquí o haz clic para seleccionar
            </p>
            <p className={styles.instructionsSecondary}>
              CSV (máx. {LIMITS_NUEVOS.MAX_CSV_SIZE_MB} MB) o PDF (máx. {LIMITS_NUEVOS.MAX_PDF_IMPORT_SIZE_MB} MB)
            </p>
          </div>
        )}
      </div>

      {error && (
        <div className={styles.errorMessage} role="alert">
          <Warning size={18} weight="bold" />
          <span>{error}</span>
        </div>
      )}
    </div>
  );
}

FileUploader.propTypes = {
  /** Callback cuando se selecciona un archivo válido */
  onFileSelect: PropTypes.func.isRequired,
  /** Deshabilitar la carga de archivos */
  disabled: PropTypes.bool,
};

FileUploader.defaultProps = {
  disabled: false,
};
