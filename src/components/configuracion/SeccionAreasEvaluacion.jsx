import { useState, useEffect, useCallback, useRef } from 'react';
import { Plus, Trash } from '@phosphor-icons/react';
import {
  getAreasEvaluacion,
  createAreaEvaluacion,
  deleteAreaEvaluacion,
} from '../../services/ponderacionService';
import styles from './SeccionAreasEvaluacion.module.css';

/**
 * Sección Áreas de Evaluación del Centro de Configuración.
 * Muestra lista de áreas existentes con formulario inline para crear y opción de eliminar.
 * Valida unicidad case-insensitive y bloquea eliminación si el área tiene calificaciones.
 */
export default function SeccionAreasEvaluacion() {
  const [areas, setAreas] = useState([]);
  const [nombre, setNombre] = useState('');
  const [fieldError, setFieldError] = useState('');
  const [error, setError] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState(null);
  const [loading, setLoading] = useState(false);
  const didMount = useRef(false);

  // ─── Carga de datos ───
  const loadAreas = useCallback(async () => {
    setLoading(true);
    try {
      const data = await getAreasEvaluacion();
      setAreas(data);
    } catch {
      setError('Error al cargar las áreas de evaluación');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!didMount.current) {
      didMount.current = true;
      loadAreas();
    }
  }, [loadAreas]);

  // ─── Validación ───

  function validateNombre(value) {
    const trimmed = (value || '').trim();
    if (!trimmed) {
      return 'El nombre del área es requerido';
    }
    if (trimmed.length > 50) {
      return 'El nombre no puede exceder 50 caracteres';
    }
    return '';
  }

  // ─── Crear área ───

  async function handleCrearArea(e) {
    e.preventDefault();
    const validationError = validateNombre(nombre);
    if (validationError) {
      setFieldError(validationError);
      return;
    }
    setFieldError('');
    setError('');

    try {
      await createAreaEvaluacion(nombre.trim());
      setNombre('');
      await loadAreas();
    } catch (err) {
      setError(err.message);
    }
  }

  // ─── Eliminar área ───

  function handleDeleteClick(areaId) {
    if (confirmDeleteId === areaId) {
      handleConfirmDelete(areaId);
    } else {
      setConfirmDeleteId(areaId);
    }
  }

  async function handleConfirmDelete(areaId) {
    setError('');
    try {
      await deleteAreaEvaluacion(areaId);
      setConfirmDeleteId(null);
      await loadAreas();
    } catch (err) {
      setError(err.message);
      setConfirmDeleteId(null);
    }
  }

  // ─── Render ───

  return (
    <div className={styles.container}>
      <form className={styles.addForm} onSubmit={handleCrearArea}>
        <div className={styles.inputWrapper}>
          <input
            type="text"
            className={`${styles.input} ${fieldError ? styles.inputError : ''}`}
            value={nombre}
            onChange={(e) => {
              setNombre(e.target.value);
              if (fieldError) setFieldError('');
            }}
            placeholder="Tipo de actividad (ej: Examen, Tareas, Participación, Proyectos)"
            maxLength={50}
            disabled={loading}
            aria-label="Nombre del tipo de actividad"
          />
          {fieldError && (
            <span className={styles.fieldError}>{fieldError}</span>
          )}
        </div>
        <button
          type="submit"
          className={styles.btnAgregar}
          disabled={loading || !nombre.trim()}
          aria-label="Crear área de evaluación"
        >
          <Plus size={20} weight="regular" />
          Crear área
        </button>
      </form>

      {error && <p className={styles.errorMessage}>{error}</p>}

      <ul className={styles.list} aria-label="Lista de áreas de evaluación">
        {areas.length === 0 && !loading && (
          <li className={styles.emptyState}>No hay áreas de evaluación registradas</li>
        )}
        {areas.map((area) => (
          <li key={area.id} className={styles.listItem}>
            <span className={styles.itemName}>{area.nombre}</span>
            <div className={styles.itemActions}>
              {confirmDeleteId === area.id ? (
                <div className={styles.confirmActions}>
                  <span className={styles.confirmText}>¿Eliminar?</span>
                  <button
                    type="button"
                    className={styles.btnConfirmDelete}
                    onClick={() => handleConfirmDelete(area.id)}
                    disabled={loading}
                    aria-label={`Confirmar eliminar ${area.nombre}`}
                  >
                    Sí
                  </button>
                  <button
                    type="button"
                    className={styles.btnCancelDelete}
                    onClick={() => setConfirmDeleteId(null)}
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
                  onClick={() => handleDeleteClick(area.id)}
                  disabled={loading}
                  aria-label={`Eliminar ${area.nombre}`}
                >
                  <Trash size={18} weight="regular" />
                </button>
              )}
            </div>
          </li>
        ))}
      </ul>

      {loading && <p className={styles.loadingText}>Cargando...</p>}
    </div>
  );
}
