import { useState } from 'react';
import PropTypes from 'prop-types';
import { FloppyDisk, X } from '@phosphor-icons/react';
import { Button, Input } from '../common';
import { LIMITS } from '../../data';
import styles from './TopicForm.module.css';

/**
 * Formulario para crear/editar un tema.
 * Campos: nombre + asignatura (selector opcional si hay asignaturas configuradas).
 */
export default function TopicForm({
  initialData = null,
  asignaturas = [],
  prefilledAsignaturaId = null,
  onSubmit,
  onCancel,
  loading = false,
}) {
  const [nombre, setNombre] = useState('');
  const [asignaturaId, setAsignaturaId] = useState('');
  const [errors, setErrors] = useState({});

  const isEditing = !!initialData;

  // Sync from props (React 19 pattern — setState in render)
  const [prevInitialData, setPrevInitialData] = useState(initialData);
  const [prevPrefilledId, setPrevPrefilledId] = useState(prefilledAsignaturaId);
  if (initialData !== prevInitialData || prefilledAsignaturaId !== prevPrefilledId) {
    setPrevInitialData(initialData);
    setPrevPrefilledId(prefilledAsignaturaId);
    if (initialData) {
      setNombre(initialData.nombre || '');
      setAsignaturaId(initialData.asignaturaId ? String(initialData.asignaturaId) : '');
    } else {
      setNombre('');
      setAsignaturaId(prefilledAsignaturaId ? String(prefilledAsignaturaId) : '');
    }
    setErrors({});
  }

  function validate() {
    const newErrors = {};

    if (!nombre.trim()) {
      newErrors.nombre = 'El nombre es requerido';
    } else if (nombre.trim().length > LIMITS.MAX_TOPIC_NAME_LENGTH) {
      newErrors.nombre = `Máximo ${LIMITS.MAX_TOPIC_NAME_LENGTH} caracteres`;
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  }

  function handleSubmit(e) {
    e.preventDefault();
    if (!validate()) return;

    onSubmit({
      nombre: nombre.trim(),
      asignaturaId: asignaturaId ? Number(asignaturaId) : null,
    });
  }

  return (
    <form className={styles.form} onSubmit={handleSubmit} noValidate>
      <Input
        label="Nombre (asignatura o sub-tema)"
        value={nombre}
        onChange={(e) => setNombre(e.target.value)}
        placeholder="Ej: Matemáticas, Español, Lectura de comprensión"
        maxLength={LIMITS.MAX_TOPIC_NAME_LENGTH}
        error={errors.nombre}
        required
        helperText={`${nombre.length}/${LIMITS.MAX_TOPIC_NAME_LENGTH} caracteres`}
      />

      {asignaturas.length > 0 && (
        <div className={styles.fieldGroup}>
          <label className={styles.fieldLabel} htmlFor="topic-asignatura">
            Asignatura (opcional)
          </label>
          <select
            id="topic-asignatura"
            className={styles.select}
            value={asignaturaId}
            onChange={(e) => setAsignaturaId(e.target.value)}
            disabled={loading}
          >
            <option value="">Sin asignatura</option>
            {asignaturas.map(asig => (
              <option key={asig.id} value={asig.id}>{asig.nombre}</option>
            ))}
          </select>
        </div>
      )}

      <div className={styles.actions}>
        {onCancel && (
          <Button variant="secondary" onClick={onCancel} disabled={loading} icon={X}>
            Cancelar
          </Button>
        )}
        <Button type="submit" variant="primary" loading={loading} icon={FloppyDisk}>
          {isEditing ? 'Guardar cambios' : 'Crear'}
        </Button>
      </div>
    </form>
  );
}

TopicForm.propTypes = {
  initialData: PropTypes.shape({
    nombre: PropTypes.string,
    asignaturaId: PropTypes.oneOfType([PropTypes.number, PropTypes.string]),
  }),
  asignaturas: PropTypes.array,
  prefilledAsignaturaId: PropTypes.oneOfType([PropTypes.number, PropTypes.string]),
  onSubmit: PropTypes.func.isRequired,
  onCancel: PropTypes.func,
  loading: PropTypes.bool,
};
