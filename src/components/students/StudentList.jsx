import { useState, useCallback } from 'react';
import PropTypes from 'prop-types';
import { useNavigate } from 'react-router-dom';
import { UserPlus, FileText, Camera } from '@phosphor-icons/react';
import { Button, EmptyState, ConfirmDialog, Toast } from '../common';
import StudentCard from './StudentCard';
import StudentForm from './StudentForm';
import { useBAPStatus } from '../../hooks/useBAPStatus.js';
import styles from './StudentList.module.css';

/**
 * Lista de estudiantes de un grupo con CRUD completo.
 * Permite agregar, editar y eliminar (soft-delete) estudiantes.
 * Incluye opciones de importación CSV e imagen.
 */
export default function StudentList({
  students = [],
  groupId,
  onCreateStudent,
  onUpdateStudent,
  onDeleteStudent,
  onImportCSV,
  onImportImage,
  loading = false,
}) {
  const [showForm, setShowForm] = useState(false);
  const [editingStudent, setEditingStudent] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [toast, setToast] = useState(null);
  const [formLoading, setFormLoading] = useState(false);

  const navigate = useNavigate();
  const estudianteIds = students.map(s => s.id);
  const bapMap = useBAPStatus(estudianteIds);

  const existingListNumbers = students.map(s => s.numeroDeLista);

  const handleOpenCreate = useCallback(() => {
    setEditingStudent(null);
    setShowForm(true);
  }, []);

  const handleEdit = useCallback((student) => {
    setEditingStudent(student);
    setShowForm(true);
  }, []);

  const handleCloseForm = useCallback(() => {
    setShowForm(false);
    setEditingStudent(null);
  }, []);

  const handleSubmit = useCallback(async (data) => {
    setFormLoading(true);
    try {
      if (editingStudent) {
        await onUpdateStudent(editingStudent.id, data);
        setToast({ message: 'Estudiante actualizado correctamente', type: 'success' });
      } else {
        await onCreateStudent({ ...data, grupoId: groupId });
        setToast({ message: 'Estudiante agregado correctamente', type: 'success' });
      }
      handleCloseForm();
    } catch (error) {
      setToast({ message: error.message || 'Error al guardar el estudiante', type: 'error' });
    } finally {
      setFormLoading(false);
    }
  }, [editingStudent, groupId, onCreateStudent, onUpdateStudent, handleCloseForm]);

  const handleDeleteRequest = useCallback((student) => {
    setDeleteTarget(student);
  }, []);

  const handleConfirmDelete = useCallback(async () => {
    if (!deleteTarget) return;
    try {
      await onDeleteStudent(deleteTarget.id);
      setToast({ message: 'Estudiante eliminado. Su historial de calificaciones se conserva.', type: 'success' });
    } catch (error) {
      setToast({ message: error.message || 'Error al eliminar el estudiante', type: 'error' });
    } finally {
      setDeleteTarget(null);
    }
  }, [deleteTarget, onDeleteStudent]);

  return (
    <div className={styles.container}>
      <div className={styles.header}>
        <h2 className={styles.title}>Estudiantes ({students.length})</h2>
        <div className={styles.headerActions}>
          {onImportCSV && (
            <Button variant="secondary" size="small" icon={FileText} onClick={onImportCSV}>
              Importar CSV
            </Button>
          )}
          {onImportImage && (
            <Button variant="secondary" size="small" icon={Camera} onClick={onImportImage}>
              Importar imagen
            </Button>
          )}
          <Button variant="primary" icon={UserPlus} onClick={handleOpenCreate}>
            Agregar estudiante
          </Button>
        </div>
      </div>

      {students.length === 0 && !loading ? (
        <EmptyState
          title="Sin estudiantes"
          message="Aún no hay estudiantes en este grupo. Agrega uno manualmente o importa una lista."
        />
      ) : (
        <div className={styles.list}>
          {students.map(student => (
            <StudentCard
              key={student.id}
              student={student}
              groupId={groupId}
              onEdit={handleEdit}
              onDelete={handleDeleteRequest}
              bapActivas={bapMap[student.id] || 0}
              onBAPClick={() => navigate(`/bap/${student.id}`)}
            />
          ))}
        </div>
      )}

      <StudentForm
        isOpen={showForm}
        onClose={handleCloseForm}
        onSubmit={handleSubmit}
        initialData={editingStudent}
        existingListNumbers={existingListNumbers}
        loading={formLoading}
      />

      <ConfirmDialog
        isOpen={!!deleteTarget}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleConfirmDelete}
        title="Eliminar estudiante"
        message={
          deleteTarget
            ? `¿Deseas eliminar a ${deleteTarget.nombreCompleto}? El historial de calificaciones se conservará para consulta futura.`
            : ''
        }
        confirmText="Eliminar"
        cancelText="Cancelar"
        variant="danger"
      />

      {toast && (
        <Toast
          message={toast.message}
          type={toast.type}
          onClose={() => setToast(null)}
        />
      )}
    </div>
  );
}

StudentList.propTypes = {
  students: PropTypes.arrayOf(
    PropTypes.shape({
      id: PropTypes.string.isRequired,
      nombreCompleto: PropTypes.string.isRequired,
      numeroDeLista: PropTypes.number.isRequired,
      activo: PropTypes.bool.isRequired,
    })
  ),
  groupId: PropTypes.string.isRequired,
  onCreateStudent: PropTypes.func.isRequired,
  onUpdateStudent: PropTypes.func.isRequired,
  onDeleteStudent: PropTypes.func.isRequired,
  onImportCSV: PropTypes.func,
  onImportImage: PropTypes.func,
  loading: PropTypes.bool,
};
