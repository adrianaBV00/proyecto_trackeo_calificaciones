import { useState } from 'react';
import PropTypes from 'prop-types';
import { BellRinging } from '@phosphor-icons/react';
import { LIMITS_NUEVOS } from '../../data/constants';
import styles from './AvisoForm.module.css';

/**
 * Formulario para crear un aviso personalizado.
 * Valida que la fecha sea futura y aplica límites de caracteres.
 */
export default function AvisoForm({ onCrear, onCancelar }) {
  const [titulo, setTitulo] = useState('');
  const [fechaHora, setFechaHora] = useState('');
  const [descripcion, setDescripcion] = useState('');
  const [errors, setErrors] = useState({});

  function esFechaFutura(fechaHoraStr) {
    if (!fechaHoraStr) return false;
    const fecha = new Date(fechaHoraStr);
    return fecha > new Date();
  }

  function validate() {
    const newErrors = {};

    if (!titulo.trim()) {
      newErrors.titulo = 'El título es requerido';
    } else if (titulo.trim().length > LIMITS_NUEVOS.MAX_TITULO_AVISO) {
      newErrors.titulo = `El título no puede exceder ${LIMITS_NUEVOS.MAX_TITULO_AVISO} caracteres`;
    }

    if (!fechaHora) {
      newErrors.fechaHora = 'La fecha y hora son requeridas';
    } else if (!esFechaFutura(fechaHora)) {
      newErrors.fechaHora = 'La fecha debe ser futura';
    }

    if (descripcion.length > LIMITS_NUEVOS.MAX_DESCRIPCION_AVISO) {
      newErrors.descripcion = `La descripción no puede exceder ${LIMITS_NUEVOS.MAX_DESCRIPCION_AVISO} caracteres`;
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  }

  function handleSubmit(e) {
    e.preventDefault();
    if (!validate()) return;

    onCrear({
      titulo: titulo.trim(),
      fechaHora,
      descripcion: descripcion.trim() || null,
    });
  }

  const submitDisabled = !titulo.trim() || !fechaHora || !esFechaFutura(fechaHora);

  return (
    <form className={styles.form} onSubmit={handleSubmit} noValidate>
      <div className={styles.header}>
        <BellRinging size={24} weight="regular" />
        <h3 className={styles.headerTitle}>Nuevo aviso</h3>
      </div>

      <div className={styles.field}>
        <label className={styles.label} htmlFor="aviso-titulo">
          Título *
        </label>
        <input
          id="aviso-titulo"
          type="text"
          className={`${styles.input} ${errors.titulo ? styles.inputError : ''}`}
          value={titulo}
          onChange={(e) => setTitulo(e.target.value)}
          placeholder="Ej: Junta de padres de familia"
          maxLength={LIMITS_NUEVOS.MAX_TITULO_AVISO}
          required
        />
        <div className={styles.fieldFooter}>
          {errors.titulo && <span className={styles.error}>{errors.titulo}</span>}
          <span className={styles.charCount}>
            {titulo.length}/{LIMITS_NUEVOS.MAX_TITULO_AVISO}
          </span>
        </div>
      </div>

      <div className={styles.field}>
        <label className={styles.label} htmlFor="aviso-fecha">
          Fecha y hora *
        </label>
        <input
          id="aviso-fecha"
          type="datetime-local"
          className={`${styles.input} ${errors.fechaHora ? styles.inputError : ''}`}
          value={fechaHora}
          onChange={(e) => setFechaHora(e.target.value)}
          required
        />
        {errors.fechaHora && <span className={styles.error}>{errors.fechaHora}</span>}
      </div>

      <div className={styles.field}>
        <label className={styles.label} htmlFor="aviso-descripcion">
          Descripción (opcional)
        </label>
        <textarea
          id="aviso-descripcion"
          className={`${styles.textarea} ${errors.descripcion ? styles.inputError : ''}`}
          value={descripcion}
          onChange={(e) => setDescripcion(e.target.value)}
          placeholder="Agrega más detalles sobre el aviso..."
          maxLength={LIMITS_NUEVOS.MAX_DESCRIPCION_AVISO}
          rows={3}
        />
        <div className={styles.fieldFooter}>
          {errors.descripcion && <span className={styles.error}>{errors.descripcion}</span>}
          <span className={styles.charCount}>
            {descripcion.length}/{LIMITS_NUEVOS.MAX_DESCRIPCION_AVISO}
          </span>
        </div>
      </div>

      <div className={styles.actions}>
        <button
          type="button"
          className={styles.btnCancelar}
          onClick={onCancelar}
        >
          Cancelar
        </button>
        <button
          type="submit"
          className={styles.btnCrear}
          disabled={submitDisabled}
        >
          Crear aviso
        </button>
      </div>
    </form>
  );
}

AvisoForm.propTypes = {
  onCrear: PropTypes.func.isRequired,
  onCancelar: PropTypes.func.isRequired,
};
