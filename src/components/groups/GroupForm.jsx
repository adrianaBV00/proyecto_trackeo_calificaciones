import { useState, useEffect } from 'react';
import PropTypes from 'prop-types';
import { FloppyDisk, X } from '@phosphor-icons/react';
import { Button, Input } from '../common';
import { GRADOS, LIMITS } from '../../data';
import styles from './GroupForm.module.css';

/**
 * Formulario para crear/editar un grupo.
 * Campos: nombre (max 50 chars), grado (1°-6°).
 */
export default function GroupForm({
  initialData = null,
  onSubmit,
  onCancel,
  loading = false,
}) {
  const [nombre, setNombre] = useState('');
  const [grado, setGrado] = useState('');
  const [errors, setErrors] = useState({});

  const isEditing = !!initialData;

  useEffect(() => {
    if (initialData) {
      setNombre(initialData.nombre || '');
      setGrado(initialData.grado || '');
    } else {
      setNombre('');
      setGrado('');
    }
    setErrors({});
  }, [initialData]);

  function validate() {
    const newErrors = {};

    if (!nombre.trim()) {
      newErrors.nombre = 'El nombre del grupo es requerido';
    } else if (nombre.trim().length > LIMITS.MAX_GROUP_NAME_LENGTH) {
      newErrors.nombre = `Máximo ${LIMITS.MAX_GROUP_NAME_LENGTH} caracteres`;
    }

    if (!grado) {
      newErrors.grado = 'El grado es requerido';
    } else if (!GRADOS.includes(grado)) {
      newErrors.grado = 'Selecciona un grado válido';
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  }

  function handleSubmit(e) {
    e.preventDefault();
    if (!validate()) return;

    onSubmit({ nombre: nombre.trim(), grado });
  }

  return (
    <form className={styles.form} onSubmit={handleSubmit} noValidate>
      <Input
        label="Nombre del grupo"
        value={nombre}
        onChange={(e) => setNombre(e.target.value)}
        placeholder="Ej: Grupo A"
        maxLength={LIMITS.MAX_GROUP_NAME_LENGTH}
        error={errors.nombre}
        required
        helperText={`${nombre.length}/${LIMITS.MAX_GROUP_NAME_LENGTH} caracteres`}
      />

      <div className={styles.selectWrapper}>
        <label className={styles.label} htmlFor="grado-select">
          Grado <span aria-hidden="true">*</span>
        </label>
        <select
          id="grado-select"
          className={`${styles.select} ${errors.grado ? styles.selectError : ''}`}
          value={grado}
          onChange={(e) => setGrado(e.target.value)}
          required
          aria-invalid={!!errors.grado}
        >
          <option value="">Seleccionar grado</option>
          {GRADOS.map((g) => (
            <option key={g} value={g}>
              {g}
            </option>
          ))}
        </select>
        {errors.grado && (
          <span className={styles.errorMessage} role="alert">
            {errors.grado}
          </span>
        )}
      </div>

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
          {isEditing ? 'Guardar cambios' : 'Crear grupo'}
        </Button>
      </div>
    </form>
  );
}

GroupForm.propTypes = {
  initialData: PropTypes.shape({
    nombre: PropTypes.string,
    grado: PropTypes.string,
  }),
  onSubmit: PropTypes.func.isRequired,
  onCancel: PropTypes.func,
  loading: PropTypes.bool,
};
