import { useState, useEffect, useCallback, useRef } from 'react';
import { Plus, PencilSimple, Trash } from '@phosphor-icons/react';
import {
  getAsignaturas,
  createAsignatura,
  updateAsignatura,
  deleteAsignatura,
  getAgrupaciones,
  createAgrupacion,
  updateAgrupacion,
  deleteAgrupacion,
} from '../../services/asignaturaService';
import styles from './SeccionAsignaturas.module.css';

/**
 * Sección de Asignaturas del Centro de Configuración.
 * Muestra lista de asignaturas con CRUD y subsección de agrupaciones.
 */
export default function SeccionAsignaturas() {
  // ─── Estado de asignaturas ───
  const [asignaturas, setAsignaturas] = useState([]);
  const [nombreAsignatura, setNombreAsignatura] = useState('');
  const [asignaturaFieldError, setAsignaturaFieldError] = useState('');
  const [asignaturaError, setAsignaturaError] = useState('');
  const [editingAsignaturaId, setEditingAsignaturaId] = useState(null);
  const [editingAsignaturaNombre, setEditingAsignaturaNombre] = useState('');
  const [confirmDeleteAsignaturaId, setConfirmDeleteAsignaturaId] = useState(null);

  // ─── Estado de agrupaciones ───
  const [agrupaciones, setAgrupaciones] = useState([]);
  const [showAgrupacionForm, setShowAgrupacionForm] = useState(false);
  const [nombreAgrupacion, setNombreAgrupacion] = useState('');
  const [selectedAsignaturaIds, setSelectedAsignaturaIds] = useState([]);
  const [agrupacionFieldError, setAgrupacionFieldError] = useState('');
  const [agrupacionError, setAgrupacionError] = useState('');
  const [editingAgrupacionId, setEditingAgrupacionId] = useState(null);
  const [editingAgrupacionNombre, setEditingAgrupacionNombre] = useState('');
  const [editingAgrupacionAsignaturaIds, setEditingAgrupacionAsignaturaIds] = useState([]);
  const [confirmDeleteAgrupacionId, setConfirmDeleteAgrupacionId] = useState(null);

  const [loading, setLoading] = useState(false);
  const didMount = useRef(false);

  // ─── Carga de datos ───
  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [asigs, agrups] = await Promise.all([getAsignaturas(), getAgrupaciones()]);
      setAsignaturas(asigs);
      setAgrupaciones(agrups);
    } catch {
      setAsignaturaError('Error al cargar los datos');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!didMount.current) {
      didMount.current = true;
      loadData();
    }
  }, [loadData]);

  // ─── Helpers ───

  /**
   * Retorna la agrupación a la que pertenece una asignatura, o null.
   * Si se está editando una agrupación, excluye esa agrupación del check.
   */
  function getAgrupacionDeAsignatura(asignaturaId, excludeAgrupacionId = null) {
    return agrupaciones.find(
      (ag) =>
        ag.id !== excludeAgrupacionId &&
        ag.asignaturasIds &&
        ag.asignaturasIds.includes(String(asignaturaId))
    ) || null;
  }

  function validateNombre(value) {
    const trimmed = (value || '').trim();
    if (trimmed.length < 2) {
      return 'El nombre debe tener entre 2 y 80 caracteres';
    }
    if (trimmed.length > 80) {
      return 'El nombre debe tener entre 2 y 80 caracteres';
    }
    return '';
  }

  // ─── CRUD Asignaturas ───

  async function handleCrearAsignatura(e) {
    e.preventDefault();
    const validationError = validateNombre(nombreAsignatura);
    if (validationError) {
      setAsignaturaFieldError(validationError);
      return;
    }
    setAsignaturaFieldError('');
    setAsignaturaError('');

    try {
      await createAsignatura(nombreAsignatura.trim());
      setNombreAsignatura('');
      await loadData();
    } catch (err) {
      setAsignaturaError(err.message);
    }
  }

  function handleStartEditAsignatura(asignatura) {
    setEditingAsignaturaId(asignatura.id);
    setEditingAsignaturaNombre(asignatura.nombre);
    setAsignaturaError('');
  }

  function handleCancelEditAsignatura() {
    setEditingAsignaturaId(null);
    setEditingAsignaturaNombre('');
  }

  async function handleSaveEditAsignatura(id) {
    const validationError = validateNombre(editingAsignaturaNombre);
    if (validationError) {
      setAsignaturaError(validationError);
      return;
    }
    setAsignaturaError('');

    try {
      await updateAsignatura(id, editingAsignaturaNombre.trim());
      setEditingAsignaturaId(null);
      setEditingAsignaturaNombre('');
      await loadData();
    } catch (err) {
      setAsignaturaError(err.message);
    }
  }

  function handleDeleteAsignaturaClick(id) {
    if (confirmDeleteAsignaturaId === id) {
      handleConfirmDeleteAsignatura(id);
    } else {
      setConfirmDeleteAsignaturaId(id);
    }
  }

  async function handleConfirmDeleteAsignatura(id) {
    setAsignaturaError('');
    try {
      await deleteAsignatura(id);
      setConfirmDeleteAsignaturaId(null);
      await loadData();
    } catch (err) {
      setAsignaturaError(err.message);
      setConfirmDeleteAsignaturaId(null);
    }
  }

  // ─── CRUD Agrupaciones ───

  function handleShowAgrupacionForm() {
    setShowAgrupacionForm(true);
    setNombreAgrupacion('');
    setSelectedAsignaturaIds([]);
    setAgrupacionFieldError('');
    setAgrupacionError('');
  }

  function handleCancelAgrupacionForm() {
    setShowAgrupacionForm(false);
    setNombreAgrupacion('');
    setSelectedAsignaturaIds([]);
    setAgrupacionFieldError('');
    setAgrupacionError('');
  }

  function handleToggleAsignaturaSelection(asignaturaId) {
    setSelectedAsignaturaIds((prev) =>
      prev.includes(String(asignaturaId))
        ? prev.filter((id) => id !== String(asignaturaId))
        : [...prev, String(asignaturaId)]
    );
  }

  async function handleCrearAgrupacion(e) {
    e.preventDefault();
    const validationError = validateNombre(nombreAgrupacion);
    if (validationError) {
      setAgrupacionFieldError(validationError);
      return;
    }
    if (selectedAsignaturaIds.length < 2 || selectedAsignaturaIds.length > 10) {
      setAgrupacionFieldError('Debe seleccionar entre 2 y 10 asignaturas');
      return;
    }
    setAgrupacionFieldError('');
    setAgrupacionError('');

    try {
      await createAgrupacion({
        nombre: nombreAgrupacion.trim(),
        asignaturasIds: selectedAsignaturaIds,
      });
      handleCancelAgrupacionForm();
      await loadData();
    } catch (err) {
      setAgrupacionError(err.message);
    }
  }

  function handleStartEditAgrupacion(agrupacion) {
    setEditingAgrupacionId(agrupacion.id);
    setEditingAgrupacionNombre(agrupacion.nombre);
    setEditingAgrupacionAsignaturaIds([...(agrupacion.asignaturasIds || [])]);
    setAgrupacionError('');
    setAgrupacionFieldError('');
  }

  function handleCancelEditAgrupacion() {
    setEditingAgrupacionId(null);
    setEditingAgrupacionNombre('');
    setEditingAgrupacionAsignaturaIds([]);
  }

  function handleToggleEditAgrupacionAsignatura(asignaturaId) {
    setEditingAgrupacionAsignaturaIds((prev) =>
      prev.includes(String(asignaturaId))
        ? prev.filter((id) => id !== String(asignaturaId))
        : [...prev, String(asignaturaId)]
    );
  }

  async function handleSaveEditAgrupacion(id) {
    const validationError = validateNombre(editingAgrupacionNombre);
    if (validationError) {
      setAgrupacionError(validationError);
      return;
    }
    if (editingAgrupacionAsignaturaIds.length < 2 || editingAgrupacionAsignaturaIds.length > 10) {
      setAgrupacionError('Debe seleccionar entre 2 y 10 asignaturas');
      return;
    }
    setAgrupacionError('');

    try {
      await updateAgrupacion(id, {
        nombre: editingAgrupacionNombre.trim(),
        asignaturasIds: editingAgrupacionAsignaturaIds,
      });
      setEditingAgrupacionId(null);
      await loadData();
    } catch (err) {
      setAgrupacionError(err.message);
    }
  }

  function handleDeleteAgrupacionClick(id) {
    if (confirmDeleteAgrupacionId === id) {
      handleConfirmDeleteAgrupacion(id);
    } else {
      setConfirmDeleteAgrupacionId(id);
    }
  }

  async function handleConfirmDeleteAgrupacion(id) {
    setAgrupacionError('');
    try {
      await deleteAgrupacion(id);
      setConfirmDeleteAgrupacionId(null);
      await loadData();
    } catch (err) {
      setAgrupacionError(err.message);
      setConfirmDeleteAgrupacionId(null);
    }
  }

  // ─── Render helpers ───

  function renderAsignaturaItem(asignatura) {
    if (editingAsignaturaId === asignatura.id) {
      return (
        <li key={asignatura.id} className={styles.listItem}>
          <div className={styles.editForm}>
            <input
              type="text"
              className={styles.input}
              value={editingAsignaturaNombre}
              onChange={(e) => setEditingAsignaturaNombre(e.target.value)}
              maxLength={80}
              aria-label="Editar nombre de asignatura"
              autoFocus
            />
            <div className={styles.editActions}>
              <button
                type="button"
                className={styles.btnSaveEdit}
                onClick={() => handleSaveEditAsignatura(asignatura.id)}
                disabled={loading}
                aria-label="Guardar cambios"
              >
                Guardar
              </button>
              <button
                type="button"
                className={styles.btnCancelEdit}
                onClick={handleCancelEditAsignatura}
                disabled={loading}
                aria-label="Cancelar edición"
              >
                Cancelar
              </button>
            </div>
          </div>
        </li>
      );
    }

    return (
      <li key={asignatura.id} className={styles.listItem}>
        <span className={styles.itemName}>{asignatura.nombre}</span>
        <div className={styles.itemActions}>
          {confirmDeleteAsignaturaId === asignatura.id ? (
            <div className={styles.confirmActions}>
              <span className={styles.confirmText}>¿Eliminar?</span>
              <button
                type="button"
                className={styles.btnConfirmDelete}
                onClick={() => handleConfirmDeleteAsignatura(asignatura.id)}
                disabled={loading}
                aria-label={`Confirmar eliminar ${asignatura.nombre}`}
              >
                Sí
              </button>
              <button
                type="button"
                className={styles.btnCancelDelete}
                onClick={() => setConfirmDeleteAsignaturaId(null)}
                disabled={loading}
                aria-label="Cancelar eliminación"
              >
                No
              </button>
            </div>
          ) : (
            <>
              <button
                type="button"
                className={styles.btnEdit}
                onClick={() => handleStartEditAsignatura(asignatura)}
                disabled={loading}
                aria-label={`Editar ${asignatura.nombre}`}
              >
                <PencilSimple size={18} weight="regular" />
              </button>
              <button
                type="button"
                className={styles.btnDelete}
                onClick={() => handleDeleteAsignaturaClick(asignatura.id)}
                disabled={loading}
                aria-label={`Eliminar ${asignatura.nombre}`}
              >
                <Trash size={18} weight="regular" />
              </button>
            </>
          )}
        </div>
      </li>
    );
  }

  function renderAsignaturaCheckbox(asignatura, isEditing = false) {
    const excludeId = isEditing ? editingAgrupacionId : null;
    const agrupacionOwner = getAgrupacionDeAsignatura(asignatura.id, excludeId);
    const isDisabled = !!agrupacionOwner;

    const selectedIds = isEditing ? editingAgrupacionAsignaturaIds : selectedAsignaturaIds;
    const isChecked = selectedIds.includes(String(asignatura.id));

    const toggleFn = isEditing
      ? handleToggleEditAgrupacionAsignatura
      : handleToggleAsignaturaSelection;

    return (
      <div
        key={asignatura.id}
        className={`${styles.checkboxItem} ${isDisabled ? styles.disabled : ''}`}
      >
        <input
          type="checkbox"
          className={styles.checkbox}
          id={`asig-${isEditing ? 'edit-' : ''}${asignatura.id}`}
          checked={isChecked}
          onChange={() => toggleFn(asignatura.id)}
          disabled={isDisabled}
          aria-label={`Seleccionar ${asignatura.nombre}`}
        />
        <label
          htmlFor={`asig-${isEditing ? 'edit-' : ''}${asignatura.id}`}
          className={`${styles.checkboxLabel} ${isDisabled ? styles.disabledLabel : ''}`}
        >
          {asignatura.nombre}
          {isDisabled && agrupacionOwner && (
            <span className={styles.agrupacionTag}>
              En: {agrupacionOwner.nombre}
            </span>
          )}
        </label>
      </div>
    );
  }

  function renderAgrupacionItem(agrupacion) {
    if (editingAgrupacionId === agrupacion.id) {
      return (
        <li key={agrupacion.id} className={styles.listItem} style={{ flexDirection: 'column', alignItems: 'stretch' }}>
          <div className={styles.agrupacionForm}>
            <div className={styles.inputWrapper}>
              <input
                type="text"
                className={styles.input}
                value={editingAgrupacionNombre}
                onChange={(e) => setEditingAgrupacionNombre(e.target.value)}
                maxLength={80}
                placeholder="Nombre de la agrupación"
                aria-label="Editar nombre de agrupación"
                autoFocus
              />
            </div>
            <p className={styles.selectionHint}>
              Seleccione entre 2 y 10 asignaturas ({editingAgrupacionAsignaturaIds.length} seleccionadas)
            </p>
            <div className={styles.checkboxList} role="group" aria-label="Asignaturas para la agrupación">
              {asignaturas.map((asig) => renderAsignaturaCheckbox(asig, true))}
            </div>
            <div className={styles.formActions}>
              <button
                type="button"
                className={styles.btnCancelar}
                onClick={handleCancelEditAgrupacion}
                disabled={loading}
              >
                Cancelar
              </button>
              <button
                type="button"
                className={styles.btnAgregar}
                onClick={() => handleSaveEditAgrupacion(agrupacion.id)}
                disabled={loading}
              >
                Guardar
              </button>
            </div>
          </div>
        </li>
      );
    }

    const miembros = (agrupacion.asignaturasIds || [])
      .map((id) => asignaturas.find((a) => String(a.id) === String(id)))
      .filter(Boolean)
      .map((a) => a.nombre)
      .join(', ');

    return (
      <li key={agrupacion.id} className={styles.listItem}>
        <div>
          <span className={styles.itemName}>{agrupacion.nombre}</span>
          {miembros && <span className={styles.itemMeta}>({miembros})</span>}
        </div>
        <div className={styles.itemActions}>
          {confirmDeleteAgrupacionId === agrupacion.id ? (
            <div className={styles.confirmActions}>
              <span className={styles.confirmText}>¿Eliminar?</span>
              <button
                type="button"
                className={styles.btnConfirmDelete}
                onClick={() => handleConfirmDeleteAgrupacion(agrupacion.id)}
                disabled={loading}
                aria-label={`Confirmar eliminar ${agrupacion.nombre}`}
              >
                Sí
              </button>
              <button
                type="button"
                className={styles.btnCancelDelete}
                onClick={() => setConfirmDeleteAgrupacionId(null)}
                disabled={loading}
                aria-label="Cancelar eliminación"
              >
                No
              </button>
            </div>
          ) : (
            <>
              <button
                type="button"
                className={styles.btnEdit}
                onClick={() => handleStartEditAgrupacion(agrupacion)}
                disabled={loading}
                aria-label={`Editar ${agrupacion.nombre}`}
              >
                <PencilSimple size={18} weight="regular" />
              </button>
              <button
                type="button"
                className={styles.btnDelete}
                onClick={() => handleDeleteAgrupacionClick(agrupacion.id)}
                disabled={loading}
                aria-label={`Eliminar ${agrupacion.nombre}`}
              >
                <Trash size={18} weight="regular" />
              </button>
            </>
          )}
        </div>
      </li>
    );
  }

  // ─── Render principal ───

  return (
    <div className={styles.container}>
      <p className={styles.sectionHelper}>
        Administra tus asignaturas (ESP, MAT, etc.) y Campos Formativos (agrupaciones de asignaturas que se promedian juntas en la boleta).
      </p>

      {/* Sub-sección: Asignaturas */}
      <div className={styles.subsection}>
        <h3 className={styles.subsectionTitle}>Asignaturas</h3>

        <form className={styles.addForm} onSubmit={handleCrearAsignatura}>
          <div className={styles.inputWrapper}>
            <input
              type="text"
              className={`${styles.input} ${asignaturaFieldError ? styles.inputError : ''}`}
              value={nombreAsignatura}
              onChange={(e) => {
                setNombreAsignatura(e.target.value);
                if (asignaturaFieldError) setAsignaturaFieldError('');
              }}
              placeholder="Nombre de la asignatura (ej: Español, Matemáticas)"
              maxLength={80}
              disabled={loading}
              aria-label="Nombre de la asignatura"
            />
            {asignaturaFieldError && (
              <span className={styles.fieldError}>{asignaturaFieldError}</span>
            )}
          </div>
          <button
            type="submit"
            className={styles.btnAgregar}
            disabled={loading || !nombreAsignatura.trim()}
            aria-label="Crear asignatura"
          >
            <Plus size={20} weight="regular" />
            Crear asignatura
          </button>
        </form>

        {asignaturaError && <p className={styles.errorMessage}>{asignaturaError}</p>}

        <ul className={styles.list} aria-label="Lista de asignaturas">
          {asignaturas.length === 0 && !loading && (
            <li className={styles.emptyState}>No hay asignaturas registradas</li>
          )}
          {asignaturas.map((asig) => renderAsignaturaItem(asig))}
        </ul>
      </div>

      <hr className={styles.divider} />

      {/* Sub-sección: Campos Formativos */}
      <div className={styles.subsection}>
        <h3 className={styles.subsectionTitle}>Campos Formativos</h3>

        {!showAgrupacionForm && !editingAgrupacionId && (
          <button
            type="button"
            className={styles.btnAgregar}
            onClick={handleShowAgrupacionForm}
            disabled={loading || asignaturas.length < 2}
            aria-label="Crear campo formativo"
          >
            <Plus size={20} weight="regular" />
            Crear campo formativo
          </button>
        )}

        {showAgrupacionForm && (
          <form className={styles.agrupacionForm} onSubmit={handleCrearAgrupacion}>
            <div className={styles.inputWrapper}>
              <input
                type="text"
                className={`${styles.input} ${agrupacionFieldError ? styles.inputError : ''}`}
                value={nombreAgrupacion}
                onChange={(e) => {
                  setNombreAgrupacion(e.target.value);
                  if (agrupacionFieldError) setAgrupacionFieldError('');
                }}
                placeholder="Nombre del campo formativo (ej: Lenguajes, Saberes y Pensamiento Científico)"
                maxLength={80}
                disabled={loading}
                aria-label="Nombre del campo formativo"
                autoFocus
              />
              {agrupacionFieldError && (
                <span className={styles.fieldError}>{agrupacionFieldError}</span>
              )}
            </div>

            <p className={styles.selectionHint}>
              Selecciona las asignaturas que pertenecen a este campo ({selectedAsignaturaIds.length} seleccionadas)
            </p>

            <div className={styles.checkboxList} role="group" aria-label="Seleccionar asignaturas para agrupar">
              {asignaturas.map((asig) => renderAsignaturaCheckbox(asig, false))}
            </div>

            <div className={styles.formActions}>
              <button
                type="button"
                className={styles.btnCancelar}
                onClick={handleCancelAgrupacionForm}
                disabled={loading}
              >
                Cancelar
              </button>
              <button
                type="submit"
                className={styles.btnAgregar}
                disabled={loading}
              >
                <Plus size={20} weight="regular" />
                Crear agrupación
              </button>
            </div>
          </form>
        )}

        {agrupacionError && <p className={styles.errorMessage}>{agrupacionError}</p>}

        <ul className={styles.list} aria-label="Lista de campos formativos">
          {agrupaciones.length === 0 && !loading && !showAgrupacionForm && (
            <li className={styles.emptyState}>No hay campos formativos registrados</li>
          )}
          {agrupaciones.map((agrup) => renderAgrupacionItem(agrup))}
        </ul>
      </div>

      {loading && <p className={styles.loadingText}>Cargando...</p>}
    </div>
  );
}
