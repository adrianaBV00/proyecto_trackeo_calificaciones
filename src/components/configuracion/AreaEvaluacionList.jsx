import { useState } from 'react';
import PropTypes from 'prop-types';
import { Plus, Trash } from '@phosphor-icons/react';
import styles from './AreaEvaluacionList.module.css';

/**
 * Lista de áreas de evaluación con funcionalidad de agregar y eliminar.
 * Valida nombre 1-50 chars inline antes de llamar onCreate.
 */
export default function AreaEvaluacionList({ areas, onCreateArea, onDeleteArea, error, loading }) {
  const [nombre, setNombre] = useState('');
  const [fieldError, setFieldError] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState(null);

  function validateNombre(value) {
    const trimmed = value.trim();
    if (!trimmed) {
      return 'El nombre del área es requerido';
    }
    if (trimmed.length > 50) {
      return 'El nombre no puede exceder 50 caracteres';
    }
    return '';
  }

  function handleAgregar(e) {
    e.preventDefault();
    const validationError = validateNombre(nombre);
    if (validationError) {
      setFieldError(validationError);
      return;
    }
    setFieldError('');
    onCreateArea(nombre.trim());
    setNombre('');
  }

  function handleDelete(areaId) {
    if (confirmDeleteId === areaId) {
      onDeleteArea(areaId);
      setConfirmDeleteId(null);
    } else {
      setConfirmDeleteId(areaId);
    }
  }

  function handleCancelDelete() {
    setConfirmDeleteId(null);
  }

  return (
    <div className={styles.container}>
      <h3 className={styles.title}>Áreas de Evaluación</h3>

      <form className={styles.addForm} onSubmit={handleAgregar}>
        <div className={styles.inputWrapper}>
          <input
            type="text"
            className={`${styles.input} ${fieldError ? styles.fieldError : ''}`}
            value={nombre}
            onChange={(e) => {
              setNombre(e.target.value);
              if (fieldError) setFieldError('');
            }}
            placeholder="Nombre del área (ej: Examen, Tarea)"
            maxLength={50}
            disabled={loading}
            aria-label="Nombre del área de evaluación"
          />
          {fieldError && <span className={styles.error}>{fieldError}</span>}
        </div>
        <button
          type="submit"
          className={styles.btnAgregar}
          disabled={loading || !nombre.trim()}
          aria-label="Agregar área"
        >
          <Plus size={20} weight="regular" />
          Agregar
        </button>
      </form>

      {error && <p className={styles.errorMessage}>{error}</p>}

      <ul className={styles.list} aria-label="Lista de áreas de evaluación">
        {areas.length === 0 && !loading && (
          <li className={styles.emptyState}>No hay áreas de evaluación registradas</li>
        )}
        {areas.map((area) => (
          <li key={area.id} className={styles.listItem}>
            <span className={styles.areaName}>{area.nombre}</span>
            {confirmDeleteId === area.id ? (
              <div className={styles.confirmActions}>
                <span className={styles.confirmText}>¿Eliminar?</span>
                <button
                  type="button"
                  className={styles.btnConfirmDelete}
                  onClick={() => handleDelete(area.id)}
                  disabled={loading}
                  aria-label={`Confirmar eliminar ${area.nombre}`}
                >
                  Sí
                </button>
                <button
                  type="button"
                  className={styles.btnCancelDelete}
                  onClick={handleCancelDelete}
                  disabled={loading}
                  aria-label="Cancelar eliminación"
                >
                  No
                </button>
              </div>
            ) : (
              <button
                type="button"
                className={styles.btnDelete}
                onClick={() => handleDelete(area.id)}
                disabled={loading}
                aria-label={`Eliminar ${area.nombre}`}
              >
                <Trash size={18} weight="regular" />
              </button>
            )}
          </li>
        ))}
      </ul>

      {loading && <p className={styles.loadingText}>Cargando...</p>}
    </div>
  );
}

AreaEvaluacionList.propTypes = {
  areas: PropTypes.arrayOf(
    PropTypes.shape({
      id: PropTypes.oneOfType([PropTypes.string, PropTypes.number]).isRequired,
      nombre: PropTypes.string.isRequired,
    })
  ).isRequired,
  onCreateArea: PropTypes.func.isRequired,
  onDeleteArea: PropTypes.func.isRequired,
  error: PropTypes.string,
  loading: PropTypes.bool,
};

AreaEvaluacionList.defaultProps = {
  error: null,
  loading: false,
};
