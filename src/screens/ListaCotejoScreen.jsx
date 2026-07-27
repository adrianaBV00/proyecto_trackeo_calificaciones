import { useState, useCallback } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import PropTypes from 'prop-types';
import {
  ListChecks,
  Plus,
  PencilSimple,
  Trash,
  ClockCounterClockwise,
  Play,
  ArrowLeft,
  FloppyDisk,
  FilePlus,
} from '@phosphor-icons/react';
import { useGroupContext } from '../context/GroupContext.jsx';
import { db } from '../data/db.js';
import {
  crearListaCotejo,
  guardarRegistroCotejo,
  obtenerHistorialCotejo,
  editarListaCotejo,
  eliminarListaCotejo,
} from '../services/listaCotejoService.js';
import { ChecklistGrid, ChecklistForm, ChecklistHistory } from '../components/listas-cotejo';
import plantillas from '../data/plantillasCotejo.json';
import styles from './ListaCotejoScreen.module.css';

/**
 * Pantalla principal de Listas de Cotejo.
 * Permite crear, aplicar, ver historial, editar y eliminar listas de cotejo.
 */
export default function ListaCotejoScreen() {
  const { group, students } = useGroupContext();

  // Screen state: listView | creating | editing | applying | history
  const [vista, setVista] = useState('listView');
  const [listaSeleccionada, setListaSeleccionada] = useState(null);
  const [itemsSeleccionados, setItemsSeleccionados] = useState([]);
  const [registros, setRegistros] = useState({});
  const [historial, setHistorial] = useState([]);
  const [error, setError] = useState(null);
  const [success, setSuccess] = useState(null);
  const [saving, setSaving] = useState(false);
  const [loadingHistorial, setLoadingHistorial] = useState(false);

  // Modal state for deletion confirmation
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [listaAEliminar, setListaAEliminar] = useState(null);

  // Reactive query: listas de cotejo for active group
  const listas = useLiveQuery(
    () => group ? db.listasCotejo.where('grupoId').equals(group.id).toArray() : [],
    [group?.id],
    []
  );

  // Load items for a specific list
  const cargarItems = useCallback(async (listaId) => {
    const items = await db.listasCotejoItems
      .where('listaCotejoId')
      .equals(listaId)
      .sortBy('orden');
    return items.map((item) => item.descripcion);
  }, []);

  // --- CREATE from template ---
  const handleCrearDesdePlantilla = useCallback(async (plantilla) => {
    if (!group) return;
    setError(null);
    try {
      await crearListaCotejo({
        nombre: plantilla.nombre,
        items: plantilla.items,
        grupoId: group.id,
      });
      setSuccess(`Lista "${plantilla.nombre}" creada exitosamente.`);
      setTimeout(() => setSuccess(null), 3000);
    } catch (err) {
      setError(err.message || 'Error al crear la lista desde plantilla.');
    }
  }, [group]);

  // --- CREATE custom ---
  const handleCrearPersonalizada = useCallback(async (datos) => {
    if (!group) return;
    setError(null);
    try {
      await crearListaCotejo({
        nombre: datos.nombre,
        items: datos.items,
        grupoId: group.id,
      });
      setSuccess(`Lista "${datos.nombre}" creada exitosamente.`);
      setTimeout(() => setSuccess(null), 3000);
      setVista('listView');
    } catch (err) {
      setError(err.message || 'Error al crear la lista personalizada.');
    }
  }, [group]);

  // --- APPLY list ---
  const handleIniciarAplicacion = useCallback(async (lista) => {
    setError(null);
    try {
      const items = await cargarItems(lista.id);
      setListaSeleccionada(lista);
      setItemsSeleccionados(items);
      // Initialize registros with all students, all items false
      const registrosIniciales = {};
      students.forEach((student) => {
        registrosIniciales[student.id] = Array(items.length).fill(false);
      });
      setRegistros(registrosIniciales);
      setVista('applying');
    } catch (err) {
      setError(err.message || 'Error al cargar la lista para aplicar.');
    }
  }, [cargarItems, students]);

  const handleRegistroChange = useCallback((estudianteId, itemIndex, checked) => {
    setRegistros((prev) => {
      const updated = { ...prev };
      const arr = [...(updated[estudianteId] || [])];
      arr[itemIndex] = checked;
      updated[estudianteId] = arr;
      return updated;
    });
  }, []);

  const handleGuardarAplicacion = useCallback(async () => {
    if (!listaSeleccionada || !group) return;
    setError(null);
    setSaving(true);
    try {
      await guardarRegistroCotejo(listaSeleccionada.id, group.id, registros);
      setSuccess('Registro guardado exitosamente.');
      setTimeout(() => setSuccess(null), 3000);
      setVista('listView');
      setListaSeleccionada(null);
      setRegistros({});
      setItemsSeleccionados([]);
    } catch (err) {
      setError(err.message || 'Error al guardar el registro. Intente nuevamente.');
    } finally {
      setSaving(false);
    }
  }, [listaSeleccionada, group, registros]);

  // --- HISTORY ---
  const handleVerHistorial = useCallback(async (lista) => {
    setError(null);
    setLoadingHistorial(true);
    try {
      const hist = await obtenerHistorialCotejo(lista.id, 30);
      setHistorial(hist);
      setListaSeleccionada(lista);
      setVista('history');
    } catch (err) {
      setError(err.message || 'Error al cargar el historial.');
    } finally {
      setLoadingHistorial(false);
    }
  }, []);

  // --- EDIT ---
  const handleIniciarEdicion = useCallback(async (lista) => {
    setError(null);
    try {
      const items = await cargarItems(lista.id);
      setListaSeleccionada({ ...lista, items });
      setVista('editing');
    } catch (err) {
      setError(err.message || 'Error al cargar la lista para editar.');
    }
  }, [cargarItems]);

  const handleGuardarEdicion = useCallback(async (datos) => {
    if (!listaSeleccionada) return;
    setError(null);
    try {
      await editarListaCotejo(listaSeleccionada.id, {
        nombre: datos.nombre,
        items: datos.items,
      });
      setSuccess('Lista editada exitosamente.');
      setTimeout(() => setSuccess(null), 3000);
      setVista('listView');
      setListaSeleccionada(null);
    } catch (err) {
      setError(err.message || 'Error al editar la lista.');
    }
  }, [listaSeleccionada]);

  // --- DELETE ---
  const handleSolicitarEliminar = useCallback((lista) => {
    setListaAEliminar(lista);
    setShowDeleteModal(true);
  }, []);

  const handleConfirmarEliminar = useCallback(async () => {
    if (!listaAEliminar) return;
    setError(null);
    try {
      const resultado = await eliminarListaCotejo(listaAEliminar.id);

      if (resultado.tieneHistorial) {
        // Force delete: remove all associated records
        const registrosDB = await db.registrosCotejo
          .where('listaCotejoId')
          .equals(listaAEliminar.id)
          .toArray();

        await db.transaction(
          'rw',
          db.registrosCotejoDetalle,
          db.registrosCotejo,
          db.listasCotejoItems,
          db.listasCotejo,
          async () => {
            for (const reg of registrosDB) {
              await db.registrosCotejoDetalle
                .where('registroCotejoId')
                .equals(reg.id)
                .delete();
            }
            await db.registrosCotejo
              .where('listaCotejoId')
              .equals(listaAEliminar.id)
              .delete();
            await db.listasCotejoItems
              .where('listaCotejoId')
              .equals(listaAEliminar.id)
              .delete();
            await db.listasCotejo.delete(listaAEliminar.id);
          }
        );
      }

      setSuccess('Lista eliminada exitosamente.');
      setTimeout(() => setSuccess(null), 3000);
    } catch (err) {
      setError(err.message || 'Error al eliminar la lista.');
    } finally {
      setShowDeleteModal(false);
      setListaAEliminar(null);
    }
  }, [listaAEliminar]);

  const handleCancelarEliminar = useCallback(() => {
    setShowDeleteModal(false);
    setListaAEliminar(null);
  }, []);

  // --- NAVIGATION ---
  const handleVolver = useCallback(() => {
    setVista('listView');
    setListaSeleccionada(null);
    setRegistros({});
    setItemsSeleccionados([]);
    setHistorial([]);
  }, []);

  // --- RENDER: No group selected ---
  if (!group) {
    return (
      <div className={styles.screen}>
        <div className={styles.emptyState}>
          <ListChecks size={48} weight="regular" className={styles.emptyIcon} />
          <p className={styles.emptyText}>
            Selecciona un grupo para gestionar las listas de cotejo.
          </p>
        </div>
      </div>
    );
  }

  // --- RENDER: Creating ---
  if (vista === 'creating') {
    return (
      <div className={styles.screen}>
        <button
          type="button"
          className={styles.backButton}
          onClick={handleVolver}
        >
          <ArrowLeft size={18} weight="bold" />
          Volver
        </button>
        {error && (
          <div className={styles.errorBanner} role="alert">
            <span>{error}</span>
            <button
              type="button"
              className={styles.errorDismiss}
              onClick={() => setError(null)}
              aria-label="Cerrar error"
            >
              ×
            </button>
          </div>
        )}
        <ChecklistForm
          onGuardar={handleCrearPersonalizada}
          onCancelar={handleVolver}
        />
      </div>
    );
  }

  // --- RENDER: Editing ---
  if (vista === 'editing') {
    return (
      <div className={styles.screen}>
        <button
          type="button"
          className={styles.backButton}
          onClick={handleVolver}
        >
          <ArrowLeft size={18} weight="bold" />
          Volver
        </button>
        {error && (
          <div className={styles.errorBanner} role="alert">
            <span>{error}</span>
            <button
              type="button"
              className={styles.errorDismiss}
              onClick={() => setError(null)}
              aria-label="Cerrar error"
            >
              ×
            </button>
          </div>
        )}
        <ChecklistForm
          onGuardar={handleGuardarEdicion}
          onCancelar={handleVolver}
          listaInicial={listaSeleccionada}
        />
      </div>
    );
  }

  // --- RENDER: Applying ---
  if (vista === 'applying') {
    return (
      <div className={styles.screen}>
        <div className={styles.applyingContainer}>
          <div className={styles.applyingHeader}>
            <button
              type="button"
              className={styles.backButton}
              onClick={handleVolver}
            >
              <ArrowLeft size={18} weight="bold" />
              Volver
            </button>
            <h2 className={styles.applyingTitle}>
              {listaSeleccionada?.nombre}
            </h2>
            <div className={styles.applyingActions}>
              <button
                type="button"
                className={styles.cancelButton}
                onClick={handleVolver}
              >
                Cancelar
              </button>
              <button
                type="button"
                className={styles.saveButton}
                onClick={handleGuardarAplicacion}
                disabled={saving}
              >
                <FloppyDisk size={18} weight="bold" />
                {saving ? 'Guardando...' : 'Guardar'}
              </button>
            </div>
          </div>
          {error && (
            <div className={styles.errorBanner} role="alert">
              <span>{error}</span>
              <button
                type="button"
                className={styles.errorDismiss}
                onClick={() => setError(null)}
                aria-label="Cerrar error"
              >
                ×
              </button>
            </div>
          )}
          {success && (
            <div className={styles.successBanner} role="status">
              {success}
            </div>
          )}
          <ChecklistGrid
            estudiantes={students}
            items={itemsSeleccionados}
            registros={registros}
            onChange={handleRegistroChange}
          />
        </div>
      </div>
    );
  }

  // --- RENDER: History ---
  if (vista === 'history') {
    return (
      <div className={styles.screen}>
        <div className={styles.historyContainer}>
          <div className={styles.historyHeader}>
            <button
              type="button"
              className={styles.backButton}
              onClick={handleVolver}
            >
              <ArrowLeft size={18} weight="bold" />
              Volver
            </button>
            <h2 className={styles.historyTitle}>
              Historial: {listaSeleccionada?.nombre}
            </h2>
          </div>
          {loadingHistorial ? (
            <p className={styles.loadingText}>Cargando historial...</p>
          ) : (
            <ChecklistHistory historial={historial} />
          )}
        </div>
      </div>
    );
  }

  // --- RENDER: List View (default) ---
  return (
    <div className={styles.screen}>
      <header className={styles.header}>
        <div className={styles.headerLeft}>
          <h1 className={styles.title}>Listas de Cotejo</h1>
          <p className={styles.subtitle}>{group.nombre}</p>
        </div>
        <div className={styles.actions}>
          <button
            type="button"
            className={styles.actionButton}
            onClick={() => setVista('creating')}
          >
            <Plus size={18} weight="bold" />
            Nueva lista
          </button>
        </div>
      </header>

      {/* Error message */}
      {error && (
        <div className={styles.errorBanner} role="alert">
          <span>{error}</span>
          <button
            type="button"
            className={styles.errorDismiss}
            onClick={() => setError(null)}
            aria-label="Cerrar error"
          >
            ×
          </button>
        </div>
      )}

      {/* Success message */}
      {success && (
        <div className={styles.successBanner} role="status">
          {success}
        </div>
      )}

      {/* Templates section */}
      <section className={styles.templatesSection}>
        <h2 className={styles.sectionTitle}>Crear desde plantilla</h2>
        <div className={styles.templatesGrid}>
          {plantillas.map((plantilla) => (
            <button
              key={plantilla.id}
              type="button"
              className={styles.templateCard}
              onClick={() => handleCrearDesdePlantilla(plantilla)}
              aria-label={`Crear lista desde plantilla: ${plantilla.nombre}`}
            >
              <FilePlus size={22} weight="regular" className={styles.templateIcon} />
              <span className={styles.templateName}>{plantilla.nombre}</span>
            </button>
          ))}
        </div>
      </section>

      {/* Existing lists */}
      <section>
        <h2 className={styles.sectionTitle}>
          Mis listas ({listas.length})
        </h2>
        {listas.length === 0 ? (
          <div className={styles.emptyState}>
            <ListChecks size={40} weight="regular" className={styles.emptyIcon} />
            <p className={styles.emptyText}>
              No tienes listas de cotejo aún. Crea una desde una plantilla o personalizada.
            </p>
          </div>
        ) : (
          <div className={styles.listasGrid}>
            {listas.map((lista) => (
              <ListaCard
                key={lista.id}
                lista={lista}
                onAplicar={handleIniciarAplicacion}
                onHistorial={handleVerHistorial}
                onEditar={handleIniciarEdicion}
                onEliminar={handleSolicitarEliminar}
              />
            ))}
          </div>
        )}
      </section>

      {/* Delete confirmation modal */}
      {showDeleteModal && (
        <div
          className={styles.modalOverlay}
          onClick={handleCancelarEliminar}
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-modal-title"
        >
          <div
            className={styles.modal}
            onClick={(e) => e.stopPropagation()}
          >
            <h3 id="delete-modal-title" className={styles.modalTitle}>
              Eliminar lista de cotejo
            </h3>
            <p className={styles.modalMessage}>
              ¿Estás seguro de que deseas eliminar la lista &quot;{listaAEliminar?.nombre}&quot;?
              Esta acción eliminará también todo el historial de registros asociados y no se puede deshacer.
            </p>
            <div className={styles.modalActions}>
              <button
                type="button"
                className={styles.modalCancelBtn}
                onClick={handleCancelarEliminar}
              >
                Cancelar
              </button>
              <button
                type="button"
                className={styles.modalConfirmBtn}
                onClick={handleConfirmarEliminar}
              >
                Eliminar
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

/**
 * Card individual para cada lista de cotejo.
 */
function ListaCard({ lista, onAplicar, onHistorial, onEditar, onEliminar }) {
  const itemCount = useLiveQuery(
    () => db.listasCotejoItems.where('listaCotejoId').equals(lista.id).count(),
    [lista.id],
    0
  );

  return (
    <div className={styles.listaCard}>
      <div className={styles.listaInfo}>
        <h3 className={styles.listaNombre}>{lista.nombre}</h3>
        <p className={styles.listaItems}>
          {itemCount} {itemCount === 1 ? 'ítem' : 'ítems'}
        </p>
      </div>
      <div className={styles.listaActions}>
        <button
          type="button"
          className={`${styles.listaActionBtn} ${styles.listaActionBtnPrimary}`}
          onClick={() => onAplicar(lista)}
          aria-label={`Aplicar ${lista.nombre}`}
          title="Aplicar"
        >
          <Play size={16} weight="fill" />
          Aplicar
        </button>
        <button
          type="button"
          className={styles.listaActionBtn}
          onClick={() => onHistorial(lista)}
          aria-label={`Ver historial de ${lista.nombre}`}
          title="Historial"
        >
          <ClockCounterClockwise size={16} weight="regular" />
        </button>
        <button
          type="button"
          className={styles.listaActionBtn}
          onClick={() => onEditar(lista)}
          aria-label={`Editar ${lista.nombre}`}
          title="Editar"
        >
          <PencilSimple size={16} weight="regular" />
        </button>
        <button
          type="button"
          className={`${styles.listaActionBtn} ${styles.listaActionBtnDanger}`}
          onClick={() => onEliminar(lista)}
          aria-label={`Eliminar ${lista.nombre}`}
          title="Eliminar"
        >
          <Trash size={16} weight="regular" />
        </button>
      </div>
    </div>
  );
}

ListaCard.propTypes = {
  lista: PropTypes.shape({
    id: PropTypes.string.isRequired,
    nombre: PropTypes.string.isRequired,
  }).isRequired,
  onAplicar: PropTypes.func.isRequired,
  onHistorial: PropTypes.func.isRequired,
  onEditar: PropTypes.func.isRequired,
  onEliminar: PropTypes.func.isRequired,
};
