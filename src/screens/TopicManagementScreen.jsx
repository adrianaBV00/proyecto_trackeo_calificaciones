import { useState, useEffect, useCallback } from 'react';
import { Plus, BookOpen } from '@phosphor-icons/react';
import {
  Button,
  Modal,
  ConfirmDialog,
  EmptyState,
  LoadingSpinner,
  Toast,
} from '../components/common';
import { TopicList, TopicForm, EvaluationForm } from '../components/topics';
import { useAppContext } from '../context';
import { useGroupContext } from '../context/GroupContext.jsx';
import {
  getTopicsByGroup,
  createTopic,
  updateTopic,
  deleteTopic,
  createEvaluation,
  updateEvaluation,
  deleteEvaluation,
  getWeightSum,
  createEventFromEvaluation,
} from '../services';
import styles from './TopicManagementScreen.module.css';

/**
 * Pantalla de gestión de temas y evaluaciones.
 * CRUD de temas (max 50 por grupo) y evaluaciones (con ponderación opcional 1-100%).
 * Indicador visual de suma de ponderaciones.
 * Confirmación al eliminar tema/evaluación con calificaciones asociadas.
 */
export default function TopicManagementScreen() {
  const { activeGroupId } = useAppContext();
  const { group } = useGroupContext();

  const [topics, setTopics] = useState([]);
  const [loading, setLoading] = useState(true);
  const [formLoading, setFormLoading] = useState(false);

  // Topic form state
  const [showTopicModal, setShowTopicModal] = useState(false);
  const [editingTopic, setEditingTopic] = useState(null);

  // Evaluation form state
  const [showEvalModal, setShowEvalModal] = useState(false);
  const [editingEvaluation, setEditingEvaluation] = useState(null);
  const [evalTargetTopic, setEvalTargetTopic] = useState(null);

  // Delete confirmation state
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleteType, setDeleteType] = useState(null); // 'topic' | 'evaluation'
  const [deleteInfo, setDeleteInfo] = useState('');

  // Weight sum warning
  const [weightWarning, setWeightWarning] = useState(null);

  // Toast
  const [toast, setToast] = useState(null);

  const loadTopics = useCallback(async () => {
    if (!activeGroupId) {
      setTopics([]);
      setLoading(false);
      return;
    }

    try {
      setLoading(true);
      const data = await getTopicsByGroup(activeGroupId);
      setTopics(data);
    } catch (error) {
      setToast({ message: 'Error al cargar los temas', variant: 'error' });
    } finally {
      setLoading(false);
    }
  }, [activeGroupId]);

  useEffect(() => {
    loadTopics();
  }, [loadTopics]);

  // --- Topic CRUD ---

  function handleAddTopic() {
    setEditingTopic(null);
    setShowTopicModal(true);
  }

  function handleEditTopic(topic) {
    setEditingTopic(topic);
    setShowTopicModal(true);
  }

  function handleDeleteTopicRequest(topic, evaluationCount) {
    setDeleteTarget(topic);
    setDeleteType('topic');
    setDeleteInfo(
      evaluationCount > 0
        ? `Este tema tiene ${evaluationCount} ${evaluationCount === 1 ? 'evaluación asociada' : 'evaluaciones asociadas'}. Se eliminarán todas las evaluaciones y calificaciones vinculadas.`
        : ''
    );
  }

  async function handleTopicSubmit(data) {
    try {
      setFormLoading(true);

      if (editingTopic) {
        await updateTopic(editingTopic.id, data);
        setToast({ message: 'Tema actualizado correctamente', variant: 'success' });
      } else {
        await createTopic({ ...data, grupoId: activeGroupId });
        setToast({ message: 'Tema creado correctamente', variant: 'success' });
      }

      setShowTopicModal(false);
      setEditingTopic(null);
      await loadTopics();
    } catch (error) {
      setToast({ message: error.message || 'Error al guardar el tema', variant: 'error' });
    } finally {
      setFormLoading(false);
    }
  }

  // --- Evaluation CRUD ---

  function handleAddEvaluation(topic) {
    setEditingEvaluation(null);
    setEvalTargetTopic(topic);
    setShowEvalModal(true);
  }

  function handleEditEvaluation(evaluation, topic) {
    setEditingEvaluation(evaluation);
    setEvalTargetTopic(topic);
    setShowEvalModal(true);
  }

  function handleDeleteEvaluationRequest(evaluation, topic) {
    setDeleteTarget(evaluation);
    setDeleteType('evaluation');
    setEvalTargetTopic(topic);
    setDeleteInfo(
      'Se eliminarán todas las calificaciones asociadas a esta evaluación.'
    );
  }

  async function handleEvalSubmit(data) {
    try {
      setFormLoading(true);

      if (editingEvaluation) {
        await updateEvaluation(editingEvaluation.id, data);
        setToast({ message: 'Evaluación actualizada correctamente', variant: 'success' });
      } else {
        // Verificar que la suma de ponderaciones no exceda 100%
        if (data.ponderacion != null && evalTargetTopic) {
          const currentSum = await getWeightSum(evalTargetTopic.id);
          const newSum = currentSum + data.ponderacion;
          if (newSum > 100) {
            setWeightWarning(
              `No se puede guardar: la suma de ponderaciones sería ${newSum}% (excede 100% por ${newSum - 100}%).`
            );
            setFormLoading(false);
            return;
          }
        }

        const evaluationId = await createEvaluation({ ...data, temaId: evalTargetTopic.id });

        // Auto-create calendar event when evaluation has a date (Requirement 13.7)
        if (data.fecha) {
          try {
            await createEventFromEvaluation(
              { id: evaluationId, nombre: data.nombre, fecha: data.fecha },
              activeGroupId,
              evalTargetTopic.id
            );
          } catch {
            // Calendar event creation is non-blocking
          }
        }

        setToast({ message: 'Evaluación creada correctamente', variant: 'success' });
      }

      setShowEvalModal(false);
      setEditingEvaluation(null);
      setEvalTargetTopic(null);
      setWeightWarning(null);
      await loadTopics();
    } catch (error) {
      setToast({ message: error.message || 'Error al guardar la evaluación', variant: 'error' });
    } finally {
      setFormLoading(false);
    }
  }

  // --- Delete confirmation ---

  async function handleDeleteConfirm() {
    if (!deleteTarget) return;

    try {
      setFormLoading(true);

      if (deleteType === 'topic') {
        await deleteTopic(deleteTarget.id);
        setToast({ message: 'Tema eliminado correctamente', variant: 'success' });
      } else if (deleteType === 'evaluation') {
        await deleteEvaluation(deleteTarget.id);
        setToast({ message: 'Evaluación eliminada correctamente', variant: 'success' });
      }

      setDeleteTarget(null);
      setDeleteType(null);
      setDeleteInfo('');
      setEvalTargetTopic(null);
      await loadTopics();
    } catch (error) {
      setToast({ message: error.message || 'Error al eliminar', variant: 'error' });
    } finally {
      setFormLoading(false);
    }
  }

  function handleCloseDeleteDialog() {
    setDeleteTarget(null);
    setDeleteType(null);
    setDeleteInfo('');
  }

  function handleCloseTopicForm() {
    setShowTopicModal(false);
    setEditingTopic(null);
  }

  function handleCloseEvalForm() {
    setShowEvalModal(false);
    setEditingEvaluation(null);
    setEvalTargetTopic(null);
    setWeightWarning(null);
  }

  // --- No active group ---

  if (!activeGroupId) {
    return (
      <div className={styles.screen}>
        <EmptyState
          icon={BookOpen}
          title="Sin grupo activo"
          message="Selecciona un grupo para gestionar sus temas y evaluaciones."
        />
      </div>
    );
  }

  if (loading) {
    return (
      <div className={styles.screen}>
        <LoadingSpinner label="Cargando temas..." />
      </div>
    );
  }

  return (
    <div className={styles.screen}>
      <header className={styles.header}>
        <h1 className={styles.title}>Temas y Evaluaciones</h1>
        <Button variant="primary" icon={Plus} onClick={handleAddTopic}>
          Nuevo tema
        </Button>
      </header>

      {topics.length === 0 ? (
        <EmptyState
          icon={BookOpen}
          title="Sin temas"
          message="Aún no tienes temas creados para este grupo. Crea tu primer tema para organizar las evaluaciones."
          action={
            <Button variant="primary" icon={Plus} onClick={handleAddTopic}>
              Crear primer tema
            </Button>
          }
        />
      ) : (
        <TopicList
          topics={topics}
          onEditTopic={handleEditTopic}
          onDeleteTopic={handleDeleteTopicRequest}
          onAddEvaluation={handleAddEvaluation}
          onEditEvaluation={handleEditEvaluation}
          onDeleteEvaluation={handleDeleteEvaluationRequest}
        />
      )}

      {/* Modal para crear/editar tema */}
      <Modal
        isOpen={showTopicModal}
        onClose={handleCloseTopicForm}
        title={editingTopic ? 'Editar tema' : 'Nuevo tema'}
      >
        <TopicForm
          initialData={editingTopic}
          onSubmit={handleTopicSubmit}
          onCancel={handleCloseTopicForm}
          loading={formLoading}
        />
      </Modal>

      {/* Modal para crear/editar evaluación */}
      <Modal
        isOpen={showEvalModal}
        onClose={handleCloseEvalForm}
        title={
          editingEvaluation
            ? 'Editar evaluación'
            : `Nueva evaluación${evalTargetTopic ? ` - ${evalTargetTopic.nombre}` : ''}`
        }
      >
        <>
          {weightWarning && (
            <div className={styles.weightWarning} role="alert">
              {weightWarning}
            </div>
          )}
          <EvaluationForm
            initialData={editingEvaluation}
            onSubmit={handleEvalSubmit}
            onCancel={handleCloseEvalForm}
            loading={formLoading}
            groupGrado={group?.grado || ''}
          />
        </>
      </Modal>

      {/* Diálogo de confirmación para eliminar */}
      <ConfirmDialog
        isOpen={!!deleteTarget}
        onClose={handleCloseDeleteDialog}
        onConfirm={handleDeleteConfirm}
        title={deleteType === 'topic' ? 'Eliminar tema' : 'Eliminar evaluación'}
        message={
          <span>
            ¿Estás seguro de eliminar{' '}
            <strong>{deleteTarget?.nombre}</strong>?
            {deleteInfo && (
              <>
                <br />
                <br />
                {deleteInfo}
              </>
            )}
          </span>
        }
        confirmText="Eliminar"
        cancelText="Cancelar"
        variant="danger"
        loading={formLoading}
      />

      {/* Toast de notificación */}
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
