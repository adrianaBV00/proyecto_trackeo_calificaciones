import { useState, useEffect, useCallback } from 'react';
import { Plus, Trash } from '@phosphor-icons/react';
import { getAsignaturas } from '../../services/asignaturaService';
import {
  createTopicWithAsignatura,
  getTopicsGroupedByAsignatura,
  deleteTopic
} from '../../services/topicService';
import styles from './SeccionTemas.module.css';

/**
 * Sección de Temas/Conceptos del Centro de Configuración.
 * Formulario para crear temas vinculados a una asignatura y vista agrupada.
 */
export default function SeccionTemas() {
  const [nombre, setNombre] = useState('');
  const [asignaturaId, setAsignaturaId] = useState('');
  const [asignaturas, setAsignaturas] = useState([]);
  const [groupedTemas, setGroupedTemas] = useState({});
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [fieldErrors, setFieldErrors] = useState({});
  const [confirmDeleteId, setConfirmDeleteId] = useState(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [asigs, grouped] = await Promise.all([
        getAsignaturas(),
        getTopicsGroupedByAsignatura()
      ]);
      setAsignaturas(asigs);
      setGroupedTemas(grouped);
    } catch {
      setError('Error al cargar datos');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  function validate() {
    const errors = {};
    const trimmed = nombre.trim();

    if (!trimmed) {
      errors.nombre = 'El nombre del tema es requerido';
    } else if (trimmed.length < 2) {
      errors.nombre = 'El nombre debe tener al menos 2 caracteres';
    } else if (trimmed.length > 100) {
      errors.nombre = 'El nombre no puede exceder 100 caracteres';
    }

    if (!asignaturaId) {
      errors.asignatura = 'Debe seleccionar una asignatura';
    }

    return errors;
  }

  async function handleAgregar(e) {
    e.preventDefault();
    const errors = validate();
    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      return;
    }

    setFieldErrors({});
    setError('');
    setLoading(true);

    try {
      await createTopicWithAsignatura({
        nombre: nombre.trim(),
        asignaturaId: Number(asignaturaId)
      });
      setNombre('');
      setAsignaturaId('');
      await loadData();
    } catch (err) {
      setError(err.message || 'Error al crear el tema');
    } finally {
      setLoading(false);
    }
  }

  async function handleDelete(temaId) {
    if (confirmDeleteId === temaId) {
      setLoading(true);
      setError('');
      try {
        await deleteTopic(temaId);
        setConfirmDeleteId(null);
        await loadData();
      } catch (err) {
        setError(err.message || 'Error al eliminar el tema');
      } finally {
        setLoading(false);
      }
    } else {
      setConfirmDeleteId(temaId);
    }
  }

  function handleCancelDelete() {
    setConfirmDeleteId(null);
  }

  // Build grouped display: asignaturas with their temas
  const asignaturaMap = {};
  for (const asig of asignaturas) {
    asignaturaMap[String(asig.id)] = asig.nombre;
  }

  // Sort groups: asignaturas first (sorted by name), then "Sin asignatura" last
  const groupKeys = Object.keys(groupedTemas);
  const sortedKeys = groupKeys
    .filter(k => k !== 'null')
    .sort((a, b) => (asignaturaMap[a] || '').localeCompare(asignaturaMap[b] || ''));

  if (groupedTemas['null'] && groupedTemas['null'].length > 0) {
    sortedKeys.push('null');
  }

  return (
    <div className={styles.container}>
      <h3 className={styles.title}>Temas / Conceptos</h3>

      <form className={styles.addForm} onSubmit={handleAgregar}>
        <div className={styles.fieldsWrapper}>
          <div className={styles.inputWrapper}>
            <input
              type="text"
              className={`${styles.input} ${fieldErrors.nombre ? styles.fieldError : ''}`}
              value={nombre}
              onChange={(e) => {
                setNombre(e.target.value);
                if (fieldErrors.nombre) {
                  setFieldErrors(prev => ({ ...prev, nombre: '' }));
                }
              }}
              placeholder="Nombre del tema (ej: Fracciones, Verbos irregulares)"
              maxLength={100}
              disabled={loading}
              aria-label="Nombre del tema"
            />
            {fieldErrors.nombre && <span className={styles.error}>{fieldErrors.nombre}</span>}
          </div>

          <div className={styles.inputWrapper}>
            <select
              className={`${styles.select} ${fieldErrors.asignatura ? styles.fieldError : ''}`}
              value={asignaturaId}
              onChange={(e) => {
                setAsignaturaId(e.target.value);
                if (fieldErrors.asignatura) {
                  setFieldErrors(prev => ({ ...prev, asignatura: '' }));
                }
              }}
              disabled={loading || asignaturas.length === 0}
              aria-label="Seleccionar asignatura"
            >
              <option value="">-- Seleccionar asignatura --</option>
              {asignaturas.map((asig) => (
                <option key={asig.id} value={asig.id}>
                  {asig.nombre}
                </option>
              ))}
            </select>
            {fieldErrors.asignatura && <span className={styles.error}>{fieldErrors.asignatura}</span>}
          </div>

          <button
            type="submit"
            className={styles.btnAgregar}
            disabled={loading || !nombre.trim() || !asignaturaId}
            aria-label="Agregar tema"
          >
            <Plus size={20} weight="regular" />
            Agregar tema
          </button>
        </div>
      </form>

      {error && <p className={styles.errorMessage}>{error}</p>}

      {loading && <p className={styles.loadingText}>Cargando...</p>}

      {!loading && sortedKeys.length === 0 && (
        <p className={styles.emptyState}>No hay temas registrados</p>
      )}

      <div className={styles.groupedContainer} aria-label="Temas agrupados por asignatura">
        {sortedKeys.map((key) => {
          const temas = groupedTemas[key];
          const groupName = key === 'null'
            ? 'Sin asignatura'
            : (asignaturaMap[key] || 'Asignatura desconocida');

          return (
            <div key={key} className={styles.asignaturaGroup}>
              <h4 className={styles.groupHeader}>{groupName}</h4>
              <ul className={styles.temasList}>
                {temas.map((tema) => (
                  <li key={tema.id} className={styles.temaItem}>
                    <span className={styles.temaName}>{tema.nombre}</span>
                    {confirmDeleteId === tema.id ? (
                      <div className={styles.confirmActions}>
                        <span className={styles.confirmText}>¿Eliminar?</span>
                        <button
                          type="button"
                          className={styles.btnConfirmDelete}
                          onClick={() => handleDelete(tema.id)}
                          disabled={loading}
                          aria-label={`Confirmar eliminar ${tema.nombre}`}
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
                        onClick={() => handleDelete(tema.id)}
                        disabled={loading}
                        aria-label={`Eliminar ${tema.nombre}`}
                      >
                        <Trash size={18} weight="regular" />
                      </button>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          );
        })}
      </div>
    </div>
  );
}
