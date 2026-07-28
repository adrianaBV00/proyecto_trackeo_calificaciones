import PropTypes from 'prop-types';
import { Lightbulb, Check, PencilSimple, X } from '@phosphor-icons/react';
import styles from './TemplateSuggestion.module.css';

/**
 * Sugerencia de template de observaciones basado en nivel SEP.
 * Muestra un texto sugerido con 3 botones de acción.
 * Validates: Requirements 7.3
 *
 * @param {Object} props
 * @param {string} props.textoSugerido - Texto del template
 * @param {Function} props.onAceptar - Inserta texto tal cual
 * @param {Function} props.onEditar - Inserta texto en modo editable
 * @param {Function} props.onIgnorar - Descarta sugerencia
 */
export default function TemplateSuggestion({ textoSugerido, onAceptar, onEditar, onIgnorar }) {
  return (
    <div className={styles.card}>
      <div className={styles.header}>
        <span className={styles.icon}>
          <Lightbulb size={20} weight="regular" />
        </span>
        <span className={styles.titulo}>Sugerencia de observaciones</span>
      </div>

      <p className={styles.texto}>{textoSugerido}</p>

      <div className={styles.acciones}>
        <button
          type="button"
          className={styles.btnAceptar}
          onClick={onAceptar}
          aria-label="Aceptar sugerencia"
        >
          <Check size={18} weight="bold" />
          Aceptar
        </button>
        <button
          type="button"
          className={styles.btnEditar}
          onClick={onEditar}
          aria-label="Editar sugerencia"
        >
          <PencilSimple size={18} weight="regular" />
          Editar
        </button>
        <button
          type="button"
          className={styles.btnIgnorar}
          onClick={onIgnorar}
          aria-label="Ignorar sugerencia"
        >
          <X size={18} weight="regular" />
          Ignorar
        </button>
      </div>
    </div>
  );
}

TemplateSuggestion.propTypes = {
  textoSugerido: PropTypes.string.isRequired,
  onAceptar: PropTypes.func.isRequired,
  onEditar: PropTypes.func.isRequired,
  onIgnorar: PropTypes.func.isRequired,
};
