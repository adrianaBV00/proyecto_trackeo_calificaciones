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
import { useCreateEvaluation } from '../hooks/useCreateEvaluation.js';
import {
  deleteEvaluation,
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

  const [toast, setToast] = useState(null);
  const [filterAsignatura, setFilterAsignatura] = useState('');

  // Evaluation form
  const [showEvalModal, setShowEvalModal] = useState(false);
  const [editingEvaluation, setEditingEvaluation] = useState(null);

  // Delete
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleteLoading, setDeleteLoading] = useState(false);

  // Shared creation hook
  const {
    loading: formLoading,
    submitEvaluation,
    asignaturaMap,
    topics,
  } = useCreateEvaluation();

  // Reactive data
  const asignaturas = useLiveQuery(
    () => db.asignaturas?.toArray().catch(() => []) ?? Promise.resolve([]),
    [],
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

  // Filtrar evaluaciones por asignatura seleccionada
  const filteredEvaluaciones = useMemo(() => {
    let evals = evaluaciones || [];
    if (filterAsignatura) {
      const temasDeAsignatura = (topics || [])
        .filter(t => String(t.asignaturaId) === filterAsignatura)
        .map(t => t.id);
      evals = evals.filter(e => temasDeAsignatura.includes(e.temaId));
    }
    return [...evals].sort((a, b) => (b.fecha || '').localeCompare(a.fecha || ''));
  }, [evaluaciones, filterAsignatura, topics]);

  // ─── Crear / editar evaluación ───────────────────────────────────────────────
  async function handleEvalSubmit(data) {
    try {
      const result = await submitEvaluation(data, editingEvaluation);
      if (!result.ok) {
        setToast({ message: 'Selecciona un grupo primero', variant: 'error' });
        return;
      }
      setToast({
        message: editingEvaluation ? 'Actividad actualizada' : 'Actividad creada',
        variant: 'success',
      });
      setShowEvalModal(false);
      setEditingEvaluation(null);
    } catch (error) {
      setToast({ message: error.message || 'Error al guardar', variant: 'error' });
    }
  }

  function handleEditEvaluation(evaluation) {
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
      setDeleteLoading(true);
      await deleteEvaluation(deleteTarget.id);
      setToast({ message: 'Actividad eliminada', variant: 'success' });
      setDeleteTarget(null);
    } catch (error) {
      setToast({ message: error.message || 'Error al eliminar', variant: 'error' });
    } finally {
      setDeleteLoading(false);
    }
  }

  const handleCloseModal = useCallback(() => {
    setShowEvalModal(false);
    setEditingEvaluation(null);
  }, []);

  // ─── Sin grupo activo ────────────────────────────────────────────────────────
  if (!activeGroupId) {
    return (
      <div className={styles.screen}>
        <EmptyState
          icon={BookOpen}
          title="Sin grupo activo"
          message="Selecciona un grupo para gestionar evaluaciones."
        />
      </div>
    );
  }

  return (
    <div className={styles.screen}>
      <header className={styles.header}>
        <h1 className={styles.title}>Mis Actividades</h1>
        <Button
          variant="primary"
          icon={Plus}
          onClick={() => { setEditingEvaluation(null); setShowEvalModal(true); }}
        >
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
            <Button
              variant="primary"
              icon={Plus}
              onClick={() => { setEditingEvaluation(null); setShowEvalModal(true); }}
            >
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
                    {asigNombre && (
                      <span className={styles.evalAsignatura}>{asigNombre}</span>
                    )}
                    {ev.concepto && (
                      <span className={styles.evalConcepto}>{ev.concepto}</span>
                    )}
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

      {/* Diálogo de confirmación de eliminación */}
      <ConfirmDialog
        isOpen={!!deleteTarget}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDeleteConfirm}
        title="Eliminar actividad"
        message={
          <span>
            ¿Eliminar <strong>{deleteTarget?.nombre}</strong>? Se eliminarán las
            calificaciones asociadas.
          </span>
        }
        confirmText="Eliminar"
        cancelText="Cancelar"
        variant="danger"
        loading={deleteLoading}
      />

      {toast && (
        <Toast
          message={toast.message}
          variant={toast.variant}
          onDismiss={() => setToast(null)}
        />
      )}
    </div>
  );
}
