import { useState, useEffect } from 'react';
import PropTypes from 'prop-types';
import { FloppyDisk } from '@phosphor-icons/react';
import { Button, Input, Modal } from '../common';
import styles from './StudentForm.module.css';

/**
 * Formulario para crear o editar un estudiante.
 * Solo pide el nombre completo — el número de lista se asigna
 * automáticamente según el orden alfabético del grupo.
 */
export default function StudentForm({
  isOpen,
  onClose,
  onSubmit,
  initialData = null,
  loading = false,
}) {
  const [nombreCompleto, setNombreCompleto] = useState('');
  const [errors, setErrors] = useState({});

  const isEditing = !!initialData;

  useEffect(() => {
    if (isOpen) {
      if (initialData) {
        setNombreCompleto(initialData.nombreCompleto || '');
      } else {
        setNombreCompleto('');
      }
      setErrors({});
    }
  }, [isOpen, initialData]);

  function validate() {
    const newErrors = {};
    const trimmedName = nombreCompleto.trim();
    if (!trimmedName) {
      newErrors.nombreCompleto = 'El nombre completo es requerido';
    } else if (trimmedName.length > 100) {
      newErrors.nombreCompleto = 'El nombre no puede exceder 100 caracteres';
    }
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  }

  function handleSubmit(e) {
    e.preventDefault();
    if (!validate()) return;
    // Solo envía nombreCompleto — el servicio asigna numeroDeLista automáticamente
    onSubmit({ nombreCompleto: nombreCompleto.trim() });
  }

  const title = isEditing ? 'Editar estudiante' : 'Agregar estudiante';

  const footer = (
    <div className={styles.actions}>
      <Button variant="secondary" onClick={onClose} disabled={loading}>
        Cancelar
      </Button>
      <Button
        type="submit"
        variant="primary"
        icon={FloppyDisk}
        loading={loading}
        onClick={handleSubmit}
      >
        {isEditing ? 'Guardar cambios' : 'Agregar'}
      </Button>
    </div>
  );

  return (
    <Modal isOpen={isOpen} onClose={onClose} title={title} footer={footer}>
      <form onSubmit={handleSubmit} className={styles.form} noValidate>
        <Input
          label="Nombre completo"
          value={nombreCompleto}
          onChange={(e) => setNombreCompleto(e.target.value)}
          placeholder="Ej. Juan Pérez López"
          error={errors.nombreCompleto}
          required
          maxLength={100}
          autoFocus
          helperText="El número de lista se asigna automáticamente por orden alfabético"
        />
      </form>
    </Modal>
  );
}

StudentForm.propTypes = {
  isOpen: PropTypes.bool.isRequired,
  onClose: PropTypes.func.isRequired,
  onSubmit: PropTypes.func.isRequired,
  initialData: PropTypes.shape({
    nombreCompleto: PropTypes.string,
    numeroDeLista: PropTypes.number,
  }),
  loading: PropTypes.bool,
};
