import { useState, useMemo, useCallback } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { Plus, BookOpen, PencilSimple, Trash } from '@phosphor-icons/react';
import {
  Button,
  Modal,
  ConfirmDialog,
  EmptyState,
  Toast,
} from '../components/common';
import { EvaluationForm } from '../components/topics';
import { useAppContext } from '../context';
import { useGroupContext } from '../context/GroupContext.jsx';
import {
  createTopic,
  createEvaluation,
  updateEvaluation,
  deleteEvaluation,
  createEventFromEvaluation,
} from '../services';
import { db } from '../data/db.js';
import styles from './TopicManagementScreen.module.css';

/**
 * Pantalla de Evaluaciones — lista plana.
 * El maestro ve todas sus actividades/evaluaciones en una lista filtrable por asignatura.
 * Al crear una nueva, selecciona asignatura + llena datos y se crea automáticamente.
 * El "tema" intermedio se crea en segundo plano si no existe.
 */
export default function TopicManagementScreen() {
  const { activeGroupId } = useAppContext();
  const { group } = useGroupContext();

  const [formLoading, setFormLoading] = useState(false);
  const [toast, setToast] = useState(null);
  const [filterAsignatura, setFilterAsignatura] = useState('');

  // Evaluation form
  const [showEvalModal, setShowEvalModal] = useState(false);
  const [editingEvaluation, setEditingEvaluation] = useState(null);

  // Delete
  const [deleteTarget, setDeleteTarget] = useState(null);

  // Reactive data
  const asignaturas = useLiveQuery(
    () => db.asignaturas?.toArray().catch(() => []) ?? Promise.resolve([]),
    [],
    []
  );

  const topics = useLiveQuery(
    () => activeGroupId
      ? db.temas.where('grupoId').equals(activeGroupId).toArray()
      : Promise.resolve([]),
    [activeGroupId],
    []
  );

  // Todas las evaluaciones del grupo (de todos sus temas)
  const evaluaciones = useLiveQuery(
    async () => {
      if (!topics || topics.length === 0) return [];
      const temaIds = topics.map(t => t.id);
      return await db.evaluaciones.where('temaId').anyOf(temaIds).toArray();
    },
    [topics?.length],
    []
  );

  // Mapa tema → asignatura para mostrar badges
  const temaAsignaturaMap = useMemo(() => {
    const map = {};
    (topics || []).forEach(t => { map[t.id] = t.asignaturaId; });
    return map;
  }, [topics]);

  const asignaturaMap = useMemo(() => {
    const map = {};
    (asignaturas || []).forEach(a => { map[String(a.id)] = a.nombre; });
    return map;
  }, [asignaturas]);

  // Filtrar evaluaciones por asignatura seleccionada
  const filteredEvaluaciones = useMemo(() => {
    let evals = evaluaciones || [];
    if (filterAsignatura) {
      const temasDeAsignatura = (topics || [])
        .filter(t => String(t.asignaturaId) === filterAsignatura)
        .map(t => t.id);
      evals = evals.filter(e => temasDeAsignatura.includes(e.temaId));
    }
    // Ordenar por fecha descendente
    return [...evals].sort((a, b) => (b.fecha || '').localeCompare(a.fecha || ''));
  }, [evaluaciones, filterAsignatura, topics]);

  // --- Crear evaluación (con auto-creación de tema si no existe) ---
  async function handleEvalSubmit(data) {
    try {
      setFormLoading(true);

      if (editingEvaluation) {
        // Editar evaluación existente
        await updateEvaluation(editingEvaluation.id, data);
        setToast({ message: 'Actividad actualizada', variant: 'success' });
      } else {
        // Crear nueva: necesitamos un temaId
        // Usar la asignatura seleccionada en el formulario
        const selectedAsignaturaId = data.asignaturaId || filterAsignatura || null;
        let temaId = null;

        if (activeGroupId && selectedAsignaturaId) {
          // Buscar tema existente para esta asignatura en el grupo
          const existingTema = (topics || []).find(
            t => String(t.asignaturaId) === String(selectedAsignaturaId)
          );
          if (existingTema) {
            temaId = existingTema.id;
          } else {
            // Crear tema implícito con el nombre de la asignatura
            const asigNombre = asignaturaMap[String(selectedAsignaturaId)] || 'General';
            temaId = await createTopic({
              grupoId: activeGroupId,
              nombre: asigNombre,
              asignaturaId: Number(selectedAsignaturaId),
            });
          }
        } else if (activeGroupId) {
          // Sin asignatura: buscar o crear tema "General"
          const existingGeneral = (topics || []).find(t => !t.asignaturaId);
          if (existingGeneral) {
            temaId = existingGeneral.id;
          } else {
            temaId = await createTopic({
              grupoId: activeGroupId,
              nombre: 'General',
              asignaturaId: null,
            });
          }
        }

        if (!temaId) {
          setToast({ message: 'Selecciona un grupo primero', variant: 'error' });
          setFormLoading(false);
          return;
        }

        const evalId = await createEvaluation({ ...data, temaId });

        // Crear evento en calendario si tiene fecha
        if (data.fecha) {
          try {
            await createEventFromEvaluation(
              { id: evalId, nombre: data.nombre, fecha: data.fecha },
              activeGroupId,
              temaId
            );
          } catch { /* non-blocking */ }
        }

        setToast({ message: 'Actividad creada', variant: 'success' });
      }

      setShowEvalModal(false);
      setEditingEvaluation(null);
    } catch (error) {
      setToast({ message: error.message || 'Error al guardar', variant: 'error' });
    } finally {
      setFormLoading(false);
    }
  }

  function handleEditEvaluation(evaluation) {
    // Enrich with asignaturaId from the tema for form pre-fill
    const asigId = temaAsignaturaMap[evaluation.temaId];
    setEditingEvaluation({ ...evaluation, asignaturaId: asigId ? String(asigId) : '' });
    setShowEvalModal(true);
  }

  function handleDeleteRequest(evaluation) {
    setDeleteTarget(evaluation);
  }

  async function handleDeleteConfirm() {
    if (!deleteTarget) return;
    try {
      setFormLoading(true);
      await deleteEvaluation(deleteTarget.id);
      setToast({ message: 'Actividad eliminada', variant: 'success' });
      setDeleteTarget(null);
    } catch (error) {
      setToast({ message: error.message || 'Error al eliminar', variant: 'error' });
    } finally {
      setFormLoading(false);
    }
  }

  const handleCloseModal = useCallback(() => {
    setShowEvalModal(false);
    setEditingEvaluation(null);
  }, []);

  // --- No group ---
  if (!activeGroupId) {
    return (
      <div className={styles.screen}>
        <EmptyState icon={BookOpen} title="Sin grupo activo" message="Selecciona un grupo para gestionar evaluaciones." />
      </div>
    );
  }

  return (
    <div className={styles.screen}>
      <header className={styles.header}>
        <h1 className={styles.title}>Mis Actividades</h1>
        <Button variant="primary" icon={Plus} onClick={() => { setEditingEvaluation(null); setShowEvalModal(true); }}>
          Nueva actividad
        </Button>
      </header>

      {/* Filtro por asignatura */}
      {asignaturas.length > 0 && (
        <div className={styles.filterBar}>
          <button
            type="button"
            className={`${styles.filterPill} ${!filterAsignatura ? styles.filterPillActive : ''}`}
            onClick={() => setFilterAsignatura('')}
          >
            Todas
          </button>
          {asignaturas.map(asig => (
            <button
              key={asig.id}
              type="button"
              className={`${styles.filterPill} ${filterAsignatura === String(asig.id) ? styles.filterPillActive : ''}`}
              onClick={() => setFilterAsignatura(String(asig.id))}
            >
              {asig.nombre}
            </button>
          ))}
        </div>
      )}

      {/* Lista plana de evaluaciones */}
      {filteredEvaluaciones.length === 0 ? (
        <EmptyState
          icon={BookOpen}
          title="Sin actividades"
          message="Agrega tu primera actividad evaluable. Puede ser un examen, tarea, dictado, proyecto..."
          action={
            <Button variant="primary" icon={Plus} onClick={() => { setEditingEvaluation(null); setShowEvalModal(true); }}>
              Crear primera actividad
            </Button>
          }
        />
      ) : (
        <ul className={styles.evalsList}>
          {filteredEvaluaciones.map(ev => {
            const asigId = temaAsignaturaMap[ev.temaId];
            const asigNombre = asigId ? asignaturaMap[String(asigId)] : null;

            return (
              <li key={ev.id} className={styles.evalItem}>
                <div className={styles.evalMainInfo}>
                  <span className={styles.evalName}>{ev.nombre}</span>
                  <div className={styles.evalTags}>
                    {asigNombre && <span className={styles.evalAsignatura}>{asigNombre}</span>}
                    {ev.concepto && <span className={styles.evalConcepto}>{ev.concepto}</span>}
                  </div>
                </div>
                {ev.fecha && <span className={styles.evalDate}>{ev.fecha}</span>}
                <div className={styles.evalActions}>
                  <button
                    className={styles.iconBtnSm}
                    onClick={() => handleEditEvaluation(ev)}
                    type="button"
                    aria-label="Editar actividad"
                  >
                    <PencilSimple size={16} />
                  </button>
                  <button
                    className={`${styles.iconBtnSm} ${styles.iconBtnDanger}`}
                    onClick={() => handleDeleteRequest(ev)}
                    type="button"
                    aria-label="Eliminar actividad"
                  >
                    <Trash size={16} />
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      {/* Modal de evaluación */}
      <Modal
        isOpen={showEvalModal}
        onClose={handleCloseModal}
        title={editingEvaluation ? 'Editar actividad' : 'Nueva actividad'}
      >
        <EvaluationForm
          initialData={editingEvaluation}
          onSubmit={handleEvalSubmit}
          onCancel={handleCloseModal}
          loading={formLoading}
          groupGrado={group?.grado || ''}
        />
      </Modal>

      {/* Delete dialog */}
      <ConfirmDialog
        isOpen={!!deleteTarget}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDeleteConfirm}
        title="Eliminar actividad"
        message={<span>¿Eliminar <strong>{deleteTarget?.nombre}</strong>? Se eliminarán las calificaciones asociadas.</span>}
        confirmText="Eliminar"
        cancelText="Cancelar"
        variant="danger"
        loading={formLoading}
      />

      {toast && <Toast message={toast.message} variant={toast.variant} onDismiss={() => setToast(null)} />}
    </div>
  );
}
