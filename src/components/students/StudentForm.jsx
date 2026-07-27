import { useState, useEffect } from 'react';
import PropTypes from 'prop-types';
import { FloppyDisk } from '@phosphor-icons/react';
import { Button, Input, Modal } from '../common';
import styles from './StudentForm.module.css';

/**
 * Formulario para crear o editar un estudiante.
 * Valida nombre (max 100 chars) y número de lista (1-50, único en grupo).
 */
export default function StudentForm({
  isOpen,
  onClose,
  onSubmit,
  initialData = null,
  existingListNumbers = [],
  loading = false,
}) {
  const [nombreCompleto, setNombreCompleto] = useState('');
  const [numeroDeLista, setNumeroDeLista] = useState('');
  const [errors, setErrors] = useState({});

  const isEditing = !!initialData;

  useEffect(() => {
    if (isOpen) {
      if (initialData) {
        setNombreCompleto(initialData.nombreCompleto || '');
        setNumeroDeLista(String(initialData.numeroDeLista || ''));
      } else {
        setNombreCompleto('');
        setNumeroDeLista('');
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

    const numLista = Number(numeroDeLista);
    if (!numeroDeLista && numeroDeLista !== 0) {
      newErrors.numeroDeLista = 'El número de lista es requerido';
    } else if (!Number.isInteger(numLista) || numLista < 1 || numLista > 50) {
      newErrors.numeroDeLista = 'El número de lista debe ser un entero entre 1 y 50';
    } else {
      // Verificar unicidad, excluyendo el número actual si se está editando
      const numbersToCheck = isEditing
        ? existingListNumbers.filter(n => n !== initialData.numeroDeLista)
        : existingListNumbers;

      if (numbersToCheck.includes(numLista)) {
        newErrors.numeroDeLista = `El número de lista ${numLista} ya está asignado a otro estudiante`;
      }
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  }

  function handleSubmit(e) {
    e.preventDefault();
    if (!validate()) return;

    onSubmit({
      nombreCompleto: nombreCompleto.trim(),
      numeroDeLista: Number(numeroDeLista),
    });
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
          helperText="Máximo 100 caracteres"
        />
        <Input
          label="Número de lista"
          type="number"
          value={numeroDeLista}
          onChange={(e) => setNumeroDeLista(e.target.value)}
          placeholder="Ej. 1"
          error={errors.numeroDeLista}
          required
          min={1}
          max={50}
          helperText="Valor entre 1 y 50, único dentro del grupo"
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
  existingListNumbers: PropTypes.arrayOf(PropTypes.number),
  loading: PropTypes.bool,
};
