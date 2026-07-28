import PropTypes from 'prop-types';
import { X } from '@phosphor-icons/react';
import styles from './HeatmapSidePanel.module.css';

const MAX_CHARS = 500;

/**
 * Panel lateral deslizante con observaciones y plan de acción del alumno seleccionado.
 * Aparece cuando hay un alumno seleccionado. Auto-guardado manejado por el hook (debounce 2s).
 */
export default function HeatmapSidePanel({ alumno, observaciones, onSave, onClose }) {
  if (!alumno) return null;

  const obsValue = observaciones?.observaciones ?? '';
  const planValue = observaciones?.planAccion ?? '';

  function handleObservacionesChange(e) {
    onSave({ observaciones: e.target.value });
  }

  function handlePlanAccionChange(e) {
    onSave({ planAccion: e.target.value });
  }

  return (
    <aside className={styles.panel} aria-label={`Panel de observaciones: ${alumno.nombre}`}>
      {/* Cabecera */}
      <div className={styles.header}>
        <div className={styles.headerInfo}>
          <span className={styles.subtitle}>Observaciones</span>
          <h2 className={styles.alumnoNombre}>{alumno.nombre}</h2>
        </div>
        <button
          type="button"
          className={styles.btnCerrar}
          onClick={onClose}
          aria-label="Cerrar panel"
        >
          <X size={20} weight="regular" />
        </button>
      </div>

      {/* Indicador de auto-guardado */}
      <p className={styles.autoSaveNote}>Los cambios se guardan automáticamente</p>

      {/* Cuerpo */}
      <div className={styles.body}>
        {/* Campo: Observaciones */}
        <div className={styles.fieldGroup}>
          <label className={styles.label} htmlFor="observaciones-textarea">
            Observaciones
          </label>
          <textarea
            id="observaciones-textarea"
            className={styles.textarea}
            value={obsValue}
            onChange={handleObservacionesChange}
            maxLength={MAX_CHARS}
            placeholder="Escribe observaciones sobre el alumno en este bimestre..."
            rows={5}
            aria-describedby="observaciones-count"
          />
          <span
            id="observaciones-count"
            className={`${styles.charCount} ${obsValue.length >= MAX_CHARS ? styles.charCountMax : ''}`}
          >
            {obsValue.length}/{MAX_CHARS}
          </span>
        </div>

        {/* Campo: Plan de acción */}
        <div className={styles.fieldGroup}>
          <label className={styles.label} htmlFor="plan-accion-textarea">
            Plan de acción
          </label>
          <textarea
            id="plan-accion-textarea"
            className={styles.textarea}
            value={planValue}
            onChange={handlePlanAccionChange}
            maxLength={MAX_CHARS}
            placeholder="Describe el plan de acción para apoyar al alumno..."
            rows={5}
            aria-describedby="plan-accion-count"
          />
          <span
            id="plan-accion-count"
            className={`${styles.charCount} ${planValue.length >= MAX_CHARS ? styles.charCountMax : ''}`}
          >
            {planValue.length}/{MAX_CHARS}
          </span>
        </div>
      </div>
    </aside>
  );
}

HeatmapSidePanel.propTypes = {
  alumno: PropTypes.shape({
    id: PropTypes.string.isRequired,
    nombre: PropTypes.string.isRequired,
  }),
  observaciones: PropTypes.shape({
    observaciones: PropTypes.string,
    planAccion: PropTypes.string,
  }),
  onSave: PropTypes.func.isRequired,
  onClose: PropTypes.func.isRequired,
};

HeatmapSidePanel.defaultProps = {
  alumno: null,
  observaciones: { observaciones: '', planAccion: '' },
};
