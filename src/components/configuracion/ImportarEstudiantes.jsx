import { useState, useRef } from 'react';
import { UploadSimple, Warning, PencilSimple, Check, X, Spinner } from '@phosphor-icons/react';
import PropTypes from 'prop-types';
import {
  parseCSV,
  parsePDF,
  detectDuplicates,
  validateImportLimit,
  saveImportedStudents,
  validateImportFile
} from '../../services/importacionService';
import { LIMITS } from '../../data/constants';
import styles from './ImportarEstudiantes.module.css';

/**
 * Componente para importar estudiantes desde archivo CSV o PDF.
 * Muestra vista previa editable, detecta duplicados y valida límites.
 * Requirements: 9.2, 9.3, 9.4, 9.5, 9.6, 9.7, 9.8
 */
export default function ImportarEstudiantes({ groupId, existingStudents, onImportComplete, onCancel }) {
  const [students, setStudents] = useState([]);
  const [duplicates, setDuplicates] = useState([]);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [progress, setProgress] = useState(0);
  const [editingIndex, setEditingIndex] = useState(null);
  const [editName, setEditName] = useState('');
  const [editNumber, setEditNumber] = useState('');
  const fileInputRef = useRef(null);

  async function handleFileSelect(e) {
    const file = e.target.files?.[0];
    if (!file) return;

    setError('');
    setStudents([]);
    setDuplicates([]);
    setEditingIndex(null);

    // Validate file type
    const validation = validateImportFile(file);
    if (!validation.valid) {
      setError(validation.error);
      return;
    }

    setLoading(true);
    setProgress(0);

    try {
      let parsedStudents;

      if (validation.type === 'csv') {
        const text = await file.text();
        parsedStudents = parseCSV(text);
      } else {
        parsedStudents = await parsePDF(file, (p) => setProgress(p));
      }

      // Validate import limit
      const limitCheck = await validateImportLimit(groupId, parsedStudents.length);
      if (!limitCheck.valid) {
        setError(limitCheck.error);
        setLoading(false);
        return;
      }

      // Detect duplicates
      const dupes = detectDuplicates(parsedStudents, existingStudents);
      setStudents(parsedStudents);
      setDuplicates(dupes);
    } catch (err) {
      setError(err.message || 'El archivo no tiene un formato válido. Use PDF o CSV con columnas de número y nombre.');
    } finally {
      setLoading(false);
    }

    // Reset file input
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  }

  function handleStartEdit(index) {
    setEditingIndex(index);
    setEditName(students[index].nombreCompleto);
    setEditNumber(String(students[index].numeroDeLista));
  }

  function handleSaveEdit(index) {
    const trimmedName = editName.trim();
    const numValue = parseInt(editNumber, 10);

    // Validate name (1-100 chars)
    if (!trimmedName || trimmedName.length > LIMITS.MAX_STUDENT_NAME_LENGTH) {
      return;
    }

    // Validate number (1-50)
    if (isNaN(numValue) || numValue < LIMITS.MIN_LIST_NUMBER || numValue > LIMITS.MAX_LIST_NUMBER) {
      return;
    }

    const updatedStudents = [...students];
    updatedStudents[index] = {
      nombreCompleto: trimmedName,
      numeroDeLista: numValue
    };
    setStudents(updatedStudents);
    setEditingIndex(null);

    // Re-detect duplicates with updated data
    const dupes = detectDuplicates(updatedStudents, existingStudents);
    setDuplicates(dupes);
  }

  function handleCancelEdit() {
    setEditingIndex(null);
  }

  function handleRemoveStudent(index) {
    const updatedStudents = students.filter((_, i) => i !== index);
    setStudents(updatedStudents);

    // Re-detect duplicates
    const dupes = detectDuplicates(updatedStudents, existingStudents);
    setDuplicates(dupes);
  }

  async function handleConfirmImport() {
    if (students.length === 0) return;

    setSaving(true);
    setError('');

    try {
      // Final limit validation
      const limitCheck = await validateImportLimit(groupId, students.length);
      if (!limitCheck.valid) {
        setError(limitCheck.error);
        setSaving(false);
        return;
      }

      await saveImportedStudents(groupId, students);
      onImportComplete(students.length);
    } catch (err) {
      setError(err.message || 'Error al guardar los estudiantes');
    } finally {
      setSaving(false);
    }
  }

  function isDuplicate(index) {
    return duplicates.some(d => d.index === index);
  }

  function getDuplicateReason(index) {
    const dupe = duplicates.find(d => d.index === index);
    return dupe ? dupe.reason : null;
  }

  return (
    <div className={styles.container}>
      <h4 className={styles.title}>Importar estudiantes</h4>
      <p className={styles.description}>
        Sube un archivo CSV o PDF con los datos de tus alumnos (número de lista y nombre completo).
      </p>

      {/* File upload */}
      <div className={styles.uploadArea}>
        <label className={styles.uploadBtn} htmlFor="import-file">
          <UploadSimple size={20} weight="regular" />
          Seleccionar archivo (CSV o PDF)
          <input
            ref={fileInputRef}
            id="import-file"
            type="file"
            accept=".csv,.pdf,text/csv,application/pdf"
            onChange={handleFileSelect}
            className={styles.fileInput}
            disabled={loading || saving}
          />
        </label>
        <span className={styles.uploadHint}>
          CSV: máx. {LIMITS.MAX_CSV_ROWS} filas · PDF: máx. {LIMITS.MAX_PDF_PAGES} páginas
        </span>
      </div>

      {/* Loading state */}
      {loading && (
        <div className={styles.loadingState}>
          <Spinner size={24} weight="regular" className={styles.spinnerIcon} />
          <span>Procesando archivo... {progress > 0 ? `${progress}%` : ''}</span>
        </div>
      )}

      {/* Error message */}
      {error && (
        <div className={styles.errorBanner} role="alert">
          <Warning size={18} weight="regular" />
          <span>{error}</span>
        </div>
      )}

      {/* Preview list */}
      {students.length > 0 && !loading && (
        <div className={styles.previewSection}>
          <div className={styles.previewHeader}>
            <span className={styles.previewCount}>
              {students.length} {students.length === 1 ? 'estudiante detectado' : 'estudiantes detectados'}
            </span>
            {duplicates.length > 0 && (
              <span className={styles.duplicateWarning}>
                <Warning size={16} weight="regular" />
                {duplicates.length} {duplicates.length === 1 ? 'duplicado' : 'duplicados'}
              </span>
            )}
          </div>

          <ul className={styles.previewList} aria-label="Vista previa de estudiantes">
            {students.map((student, index) => (
              <li
                key={index}
                className={`${styles.previewItem} ${isDuplicate(index) ? styles.duplicateItem : ''}`}
              >
                {editingIndex === index ? (
                  <div className={styles.editRow}>
                    <input
                      type="number"
                      className={styles.editNumberInput}
                      value={editNumber}
                      onChange={(e) => setEditNumber(e.target.value)}
                      min={LIMITS.MIN_LIST_NUMBER}
                      max={LIMITS.MAX_LIST_NUMBER}
                      aria-label="Número de lista"
                    />
                    <input
                      type="text"
                      className={styles.editNameInput}
                      value={editName}
                      onChange={(e) => setEditName(e.target.value)}
                      maxLength={LIMITS.MAX_STUDENT_NAME_LENGTH}
                      aria-label="Nombre del estudiante"
                    />
                    <button
                      type="button"
                      className={styles.btnEditAction}
                      onClick={() => handleSaveEdit(index)}
                      aria-label="Guardar edición"
                    >
                      <Check size={18} weight="bold" />
                    </button>
                    <button
                      type="button"
                      className={styles.btnEditCancel}
                      onClick={handleCancelEdit}
                      aria-label="Cancelar edición"
                    >
                      <X size={18} weight="bold" />
                    </button>
                  </div>
                ) : (
                  <div className={styles.studentRow}>
                    <span className={styles.studentNumber}>{student.numeroDeLista}</span>
                    <span className={styles.studentName}>{student.nombreCompleto}</span>
                    {isDuplicate(index) && (
                      <span className={styles.duplicateTag}>
                        {getDuplicateReason(index) === 'nombre' ? 'Nombre duplicado' : 'Número duplicado'}
                      </span>
                    )}
                    <div className={styles.studentActions}>
                      <button
                        type="button"
                        className={styles.btnEdit}
                        onClick={() => handleStartEdit(index)}
                        aria-label={`Editar ${student.nombreCompleto}`}
                      >
                        <PencilSimple size={16} weight="regular" />
                      </button>
                      <button
                        type="button"
                        className={styles.btnRemove}
                        onClick={() => handleRemoveStudent(index)}
                        aria-label={`Eliminar ${student.nombreCompleto}`}
                      >
                        <X size={16} weight="regular" />
                      </button>
                    </div>
                  </div>
                )}
              </li>
            ))}
          </ul>

          {/* Confirm/Cancel buttons */}
          <div className={styles.importActions}>
            <button
              type="button"
              className={styles.btnConfirm}
              onClick={handleConfirmImport}
              disabled={saving || students.length === 0}
            >
              {saving ? 'Guardando...' : `Confirmar importación (${students.length})`}
            </button>
            <button
              type="button"
              className={styles.btnCancelImport}
              onClick={onCancel}
              disabled={saving}
            >
              Cancelar
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

ImportarEstudiantes.propTypes = {
  groupId: PropTypes.string.isRequired,
  existingStudents: PropTypes.arrayOf(PropTypes.shape({
    numeroDeLista: PropTypes.number,
    nombreCompleto: PropTypes.string
  })),
  onImportComplete: PropTypes.func.isRequired,
  onCancel: PropTypes.func.isRequired
};

ImportarEstudiantes.defaultProps = {
  existingStudents: []
};
