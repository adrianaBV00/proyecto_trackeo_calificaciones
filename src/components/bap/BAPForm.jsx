import { useState } from 'react';
import PropTypes from 'prop-types';
import { Tag, CalendarBlank } from '@phosphor-icons/react';
import { TIPO_BARRERA_BAP, LIMITS_NUEVOS } from '../../data/constants';
import styles from './BAPForm.module.css';

/**
 * Catálogo de tipos de barrera con etiquetas legibles.
 */
const TIPO_BARRERA_LABELS = {
  discapacidad: 'Discapacidad',
  aptitudes_sobresalientes: 'Aptitudes sobresalientes',
  dificultades_aprendizaje: 'Dificultades de aprendizaje',
  conducta: 'Conducta',
  contexto_social: 'Contexto social',
};

/**
 * Formulario para asignar una etiqueta BAP a un estudiante.
 * Solicita tipo de barrera, descripción de adecuación (10-300 chars) y fecha de inicio.
 */
export default function BAPForm({ onAsignar, onCancelar, etiquetasActivas }) {
  const [tipoBarrera, setTipoBarrera] = useState('');
  const [descripcion, setDescripcion] = useState('');
  const [fechaInicio, setFechaInicio] = useState(
    new Date().toISOString().substring(0, 10)
  );
  const [errors, setErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);

  const limitAlcanzado = etiquetasActivas >= LIMITS_NUEVOS.MAX_BAP_ETIQUETAS;

  function validate() {
    const newErrors = {};

    if (!tipoBarrera) {
      newErrors.tipoBarrera = 'Selecciona un tipo de barrera';
    }

    if (!descripcion.trim()) {
      newErrors.descripcion = 'La descripción de la adecuación es requerida';
    } else if (descripcion.trim().length < LIMITS_NUEVOS.MIN_ADECUACION_CHARS) {
      newErrors.descripcion = `La descripción debe tener al menos ${LIMITS_NUEVOS.MIN_ADECUACION_CHARS} caracteres`;
    } else if (descripcion.trim().length > LIMITS_NUEVOS.MAX_ADECUACION_CHARS) {
      newErrors.descripcion = `La descripción no puede exceder ${LIMITS_NUEVOS.MAX_ADECUACION_CHARS} caracteres`;
    }

    if (!fechaInicio) {
      newErrors.fechaInicio = 'La fecha de inicio es requerida';
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  }

  async function handleSubmit(e) {
    e.preventDefault();
    if (limitAlcanzado || !validate()) return;

    setSubmitting(true);
    try {
      await onAsignar({
        tipoBarrera,
        descripcionAdecuacion: descripcion.trim(),
        fechaInicio,
      });
    } catch (error) {
      setErrors({ general: error.message });
    } finally {
      setSubmitting(false);
    }
  }

  const submitDisabled =
    limitAlcanzado || !tipoBarrera || !descripcion.trim() ||
    descripcion.trim().length < LIMITS_NUEVOS.MIN_ADECUACION_CHARS ||
    !fechaInicio || submitting;

  return (
    <form className={styles.form} onSubmit={handleSubmit} noValidate>
      <div className={styles.header}>
        <Tag size={24} weight="regular" />
        <h3 className={styles.headerTitle}>Asignar etiqueta BAP</h3>
      </div>

      {limitAlcanzado && (
        <div className={styles.warning}>
          Este estudiante ya tiene el máximo de {LIMITS_NUEVOS.MAX_BAP_ETIQUETAS} etiquetas BAP activas.
        </div>
      )}

      {errors.general && (
        <div className={styles.errorGeneral}>{errors.general}</div>
      )}

      <div className={styles.field}>
        <label className={styles.label} htmlFor="bap-tipo">
          Tipo de barrera *
        </label>
        <select
          id="bap-tipo"
          className={`${styles.select} ${errors.tipoBarrera ? styles.inputError : ''}`}
          value={tipoBarrera}
          onChange={(e) => setTipoBarrera(e.target.value)}
          disabled={limitAlcanzado}
          required
        >
          <option value="">Seleccionar tipo de barrera...</option>
          {TIPO_BARRERA_BAP.map((tipo) => (
            <option key={tipo} value={tipo}>
              {TIPO_BARRERA_LABELS[tipo]}
            </option>
          ))}
        </select>
        {errors.tipoBarrera && (
          <span className={styles.error}>{errors.tipoBarrera}</span>
        )}
      </div>

      <div className={styles.field}>
        <label className={styles.label} htmlFor="bap-descripcion">
          Descripción de la adecuación curricular *
        </label>
        <textarea
          id="bap-descripcion"
          className={`${styles.textarea} ${errors.descripcion ? styles.inputError : ''}`}
          value={descripcion}
          onChange={(e) => setDescripcion(e.target.value)}
          placeholder="Describe la adecuación curricular aplicada al estudiante..."
          maxLength={LIMITS_NUEVOS.MAX_ADECUACION_CHARS}
          rows={4}
          disabled={limitAlcanzado}
          required
        />
        <div className={styles.fieldFooter}>
          {errors.descripcion && (
            <span className={styles.error}>{errors.descripcion}</span>
          )}
          <span className={styles.charCount}>
            {descripcion.length}/{LIMITS_NUEVOS.MAX_ADECUACION_CHARS}
          </span>
        </div>
      </div>

      <div className={styles.field}>
        <label className={styles.label} htmlFor="bap-fecha">
          <CalendarBlank size={16} weight="regular" className={styles.labelIcon} />
          Fecha de inicio *
        </label>
        <input
          id="bap-fecha"
          type="date"
          className={`${styles.input} ${errors.fechaInicio ? styles.inputError : ''}`}
          value={fechaInicio}
          onChange={(e) => setFechaInicio(e.target.value)}
          disabled={limitAlcanzado}
          required
        />
        {errors.fechaInicio && (
          <span className={styles.error}>{errors.fechaInicio}</span>
        )}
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
          className={styles.btnAsignar}
          disabled={submitDisabled}
        >
          {submitting ? 'Asignando...' : 'Asignar etiqueta'}
        </button>
      </div>
    </form>
  );
}

BAPForm.propTypes = {
  /** Callback al confirmar la asignación. Recibe { tipoBarrera, descripcionAdecuacion, fechaInicio } */
  onAsignar: PropTypes.func.isRequired,
  /** Callback al cancelar */
  onCancelar: PropTypes.func.isRequired,
  /** Número de etiquetas BAP activas actuales del estudiante */
  etiquetasActivas: PropTypes.number,
};

BAPForm.defaultProps = {
  etiquetasActivas: 0,
};
