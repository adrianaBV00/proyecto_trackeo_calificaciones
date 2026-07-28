import { useState, useEffect, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { Plus, UsersThree, ArrowLeft } from '@phosphor-icons/react';
import {
  Button,
  Modal,
  ConfirmDialog,
  EmptyState,
  LoadingSpinner,
  Toast,
} from '../components/common';
import { GroupList, GroupForm } from '../components/groups';
import { StudentList } from '../components/students';
import {
  getGroups,
  createGroup,
  updateGroup,
  deleteGroup,
  getStudentsByGroup,
  createStudent,
  updateStudent,
  deleteStudent,
  importStudentsFromCSV,
} from '../services';
import styles from './GroupManagementScreen.module.css';

/**
 * Pantalla de gestión de grupos y estudiantes.
 * Permite crear, editar y eliminar grupos con confirmación.
 * Al seleccionar un grupo, muestra la lista de estudiantes con CRUD completo.
 */
export default function GroupManagementScreen() {
  const { groupId: urlGroupId } = useParams();
  const navigate = useNavigate();
  const [groups, setGroups] = useState([]);
  const [loading, setLoading] = useState(true);
  const [formLoading, setFormLoading] = useState(false);
  const [showFormModal, setShowFormModal] = useState(false);
  const [editingGroup, setEditingGroup] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleteStudentCount, setDeleteStudentCount] = useState(0);
  const [toast, setToast] = useState(null);

  // Estado para gestión de estudiantes
  const [selectedGroup, setSelectedGroup] = useState(null);
  const [students, setStudents] = useState([]);
  const [loadingStudents, setLoadingStudents] = useState(false);

  const loadGroups = useCallback(async () => {
    try {
      setLoading(true);
      const data = await getGroups();
      setGroups(data);
    } catch {
      setToast({ message: 'Error al cargar los grupos', variant: 'error' });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadGroups();
  }, [loadGroups]);

  // Si se accede con groupId en la URL, auto-seleccionar ese grupo
  useEffect(() => {
    if (urlGroupId && groups.length > 0 && !selectedGroup) {
      const matched = groups.find(g => String(g.id) === String(urlGroupId));
      if (matched) {
        handleSelectGroup(matched);
      }
    }
  }, [urlGroupId, groups]); // eslint-disable-line react-hooks/exhaustive-deps

  // Cargar estudiantes cuando se selecciona un grupo
  const loadStudents = useCallback(async (groupId) => {
    if (!groupId) return;
    try {
      setLoadingStudents(true);
      const data = await getStudentsByGroup(groupId);
      setStudents(data.filter(s => s.activo !== false));
    } catch {
      setToast({ message: 'Error al cargar los estudiantes', variant: 'error' });
    } finally {
      setLoadingStudents(false);
    }
  }, []);

  function handleSelectGroup(group) {
    setSelectedGroup(group);
    loadStudents(group.id);
  }

  function handleBackToGroups() {
    if (urlGroupId) {
      // Vinimos desde configuración, regresar allá
      navigate('/configuracion');
    } else {
      setSelectedGroup(null);
      setStudents([]);
    }
  }

  function handleAddNew() {
    setEditingGroup(null);
    setShowFormModal(true);
  }

  function handleEdit(group) {
    setEditingGroup(group);
    setShowFormModal(true);
  }

  function handleDeleteRequest(group, studentCount) {
    setDeleteTarget(group);
    setDeleteStudentCount(studentCount);
  }

  async function handleFormSubmit(data) {
    try {
      setFormLoading(true);

      if (editingGroup) {
        await updateGroup(editingGroup.id, data);
        setToast({ message: 'Grupo actualizado correctamente', variant: 'success' });
      } else {
        await createGroup(data);
        setToast({ message: 'Grupo creado correctamente', variant: 'success' });
      }

      setShowFormModal(false);
      setEditingGroup(null);
      await loadGroups();
    } catch (err) {
      setToast({ message: err.message || 'Error al guardar el grupo', variant: 'error' });
    } finally {
      setFormLoading(false);
    }
  }

  async function handleDeleteConfirm() {
    if (!deleteTarget) return;

    try {
      setFormLoading(true);
      await deleteGroup(deleteTarget.id);
      setToast({ message: 'Grupo eliminado correctamente', variant: 'success' });
      setDeleteTarget(null);
      // Si el grupo eliminado era el seleccionado, volver a la lista
      if (selectedGroup?.id === deleteTarget.id) {
        setSelectedGroup(null);
        setStudents([]);
      }
      await loadGroups();
    } catch (err) {
      setToast({ message: err.message || 'Error al eliminar el grupo', variant: 'error' });
    } finally {
      setFormLoading(false);
    }
  }

  function handleCloseForm() {
    setShowFormModal(false);
    setEditingGroup(null);
  }

  // --- Handlers de estudiantes ---

  async function handleCreateStudent(data) {
    await createStudent(data);
    await loadStudents(selectedGroup.id);
  }

  async function handleUpdateStudent(studentId, data) {
    await updateStudent(studentId, data);
    await loadStudents(selectedGroup.id);
  }

  async function handleDeleteStudent(studentId) {
    await deleteStudent(studentId);
    await loadStudents(selectedGroup.id);
  }

  async function handleImportCSV() {
    // Crear un input file para seleccionar CSV
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.csv';
    input.onchange = async (e) => {
      const file = e.target.files?.[0];
      if (!file) return;

      try {
        const text = await file.text();
        const result = await importStudentsFromCSV(text, selectedGroup.id);
        const { imported, errors } = result;

        if (errors && errors.length > 0) {
          setToast({
            message: `Se importaron ${imported} estudiantes. ${errors.length} filas con errores.`,
            variant: 'warning',
          });
        } else {
          setToast({
            message: `Se importaron ${imported} estudiantes correctamente.`,
            variant: 'success',
          });
        }
        await loadStudents(selectedGroup.id);
      } catch (err) {
        setToast({ message: err.message || 'Error al importar CSV', variant: 'error' });
      }
    };
    input.click();
  }

  if (loading) {
    return (
      <div className={styles.screen}>
        <LoadingSpinner label="Cargando grupos..." />
      </div>
    );
  }

  // --- Vista de estudiantes de un grupo seleccionado ---
  if (selectedGroup) {
    return (
      <div className={styles.screen}>
        <header className={styles.header}>
          <div className={styles.headerBack}>
            <Button
              variant="secondary"
              icon={ArrowLeft}
              onClick={handleBackToGroups}
              aria-label="Volver a grupos"
            >
              Grupos
            </Button>
            <div className={styles.groupTitle}>
              <h1 className={styles.title}>{selectedGroup.nombre}</h1>
              <span className={styles.gradoBadge}>{selectedGroup.grado}</span>
            </div>
          </div>
        </header>

        {loadingStudents ? (
          <LoadingSpinner label="Cargando estudiantes..." />
        ) : (
          <StudentList
            students={students}
            groupId={selectedGroup.id}
            onCreateStudent={handleCreateStudent}
            onUpdateStudent={handleUpdateStudent}
            onDeleteStudent={handleDeleteStudent}
            onImportCSV={handleImportCSV}
          />
        )}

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

  // --- Vista principal de grupos ---
  return (
    <div className={styles.screen}>
      <header className={styles.header}>
        <h1 className={styles.title}>Gestión de Grupos</h1>
        <Button variant="primary" icon={Plus} onClick={handleAddNew}>
          Nuevo grupo
        </Button>
      </header>

      {groups.length === 0 ? (
        <EmptyState
          icon={UsersThree}
          title="Sin grupos"
          message="Aún no tienes grupos creados. Crea tu primer grupo para comenzar."
          action={
            <Button variant="primary" icon={Plus} onClick={handleAddNew}>
              Crear primer grupo
            </Button>
          }
        />
      ) : (
        <GroupList
          groups={groups}
          onEdit={handleEdit}
          onDelete={handleDeleteRequest}
          onSelect={handleSelectGroup}
        />
      )}

      {/* Modal para crear/editar grupo */}
      <Modal
        isOpen={showFormModal}
        onClose={handleCloseForm}
        title={editingGroup ? 'Editar grupo' : 'Nuevo grupo'}
      >
        <GroupForm
          initialData={editingGroup}
          onSubmit={handleFormSubmit}
          onCancel={handleCloseForm}
          loading={formLoading}
        />
      </Modal>

      {/* Diálogo de confirmación para eliminar */}
      <ConfirmDialog
        isOpen={!!deleteTarget}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDeleteConfirm}
        title="Eliminar grupo"
        message={
          <span>
            ¿Estás seguro de eliminar el grupo{' '}
            <strong>{deleteTarget?.nombre}</strong>?
            {deleteStudentCount > 0 && (
              <>
                <br />
                <br />
                Este grupo tiene{' '}
                <strong>
                  {deleteStudentCount}{' '}
                  {deleteStudentCount === 1 ? 'estudiante' : 'estudiantes'}
                </strong>{' '}
                que serán afectados. El historial de calificaciones se conservará.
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
