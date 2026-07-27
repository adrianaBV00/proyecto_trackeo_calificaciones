import { useState, useEffect } from 'react';
import PropTypes from 'prop-types';
import { FloppyDisk, X } from '@phosphor-icons/react';
import { Button, Input } from '../common';
import { LIMITS } from '../../data';
import styles from './TopicForm.module.css';

/**
 * Formulario para crear/editar un tema.
 * Campo: nombre (máximo 100 caracteres).
 */
export default function TopicForm({
  initialData = null,
  onSubmit,
  onCancel,
  loading = false,
}) {
  const [nombre, setNombre] = useState('');
  const [errors, setErrors] = useState({});

  const isEditing = !!initialData;

  useEffect(() => {
    if (initialData) {
      setNombre(initialData.nombre || '');
    } else {
      setNombre('');
    }
    setErrors({});
  }, [initialData]);

  function validate() {
    const newErrors = {};

    if (!nombre.trim()) {
      newErrors.nombre = 'El nombre del tema es requerido';
    } else if (nombre.trim().length > LIMITS.MAX_TOPIC_NAME_LENGTH) {
      newErrors.nombre = `Máximo ${LIMITS.MAX_TOPIC_NAME_LENGTH} caracteres`;
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  }

  function handleSubmit(e) {
    e.preventDefault();
    if (!validate()) return;

    onSubmit({ nombre: nombre.trim() });
  }

  return (
    <form className={styles.form} onSubmit={handleSubmit} noValidate>
      <Input
        label="Nombre del tema"
        value={nombre}
        onChange={(e) => setNombre(e.target.value)}
        placeholder="Ej: Fracciones, Geografía de México"
        maxLength={LIMITS.MAX_TOPIC_NAME_LENGTH}
        error={errors.nombre}
        required
        helperText={`${nombre.length}/${LIMITS.MAX_TOPIC_NAME_LENGTH} caracteres`}
      />

      <div className={styles.actions}>
        {onCancel && (
          <Button
            variant="secondary"
            onClick={onCancel}
            disabled={loading}
            icon={X}
          >
            Cancelar
          </Button>
        )}
        <Button
          type="submit"
          variant="primary"
          loading={loading}
          icon={FloppyDisk}
        >
          {isEditing ? 'Guardar cambios' : 'Crear tema'}
        </Button>
      </div>
    </form>
  );
}

TopicForm.propTypes = {
  initialData: PropTypes.shape({
    nombre: PropTypes.string,
  }),
  onSubmit: PropTypes.func.isRequired,
  onCancel: PropTypes.func,
  loading: PropTypes.bool,
};
