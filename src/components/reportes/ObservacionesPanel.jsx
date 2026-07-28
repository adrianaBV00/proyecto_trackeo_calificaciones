import { useState, useCallback } from 'react';
import PropTypes from 'prop-types';
import { NoteBlank, Check } from '@phosphor-icons/react';
import styles from './ObservacionesPanel.module.css';

const MAX_CHARS = 500;

/**
 * Panel de observaciones con textarea (máx 500 caracteres) y auto-save al perder foco.
 * Validates: Requirements 6.5, 6.6
 *
 * @param {Object} props
 * @param {string} props.observaciones - Texto actual de las observaciones
 * @param {Function} props.onChange - Callback cuando el texto cambia
 * @param {Function} props.onSave - Callback para guardar (invocado en onBlur)
 */
export default function ObservacionesPanel({ observaciones, onChange, onSave }) {
  const [saved, setSaved] = useState(false);

  const handleChange = useCallback((e) => {
    const value = e.target.value;
    // Limitar a MAX_CHARS caracteres
    if (value.length <= MAX_CHARS) {
      onChange(value);
      setSaved(false);
    }
  }, [onChange]);

  const handleBlur = useCallback(() => {
    if (onSave) {
      onSave();
      setSaved(true);
      // Ocultar indicador después de 2 segundos
      setTimeout(() => setSaved(false), 2000);
    }
  }, [onSave]);

  const charCount = observaciones ? observaciones.length : 0;
  const isNearLimit = charCount >= MAX_CHARS * 0.9;

  return (
    <div className={styles.panel}>
      <h4 className={styles.titulo}>
        <span className={styles.tituloIcon}>
          <NoteBlank size={20} weight="regular" />
        </span>
        Observaciones
      </h4>

      <textarea
        className={styles.textarea}
        value={observaciones || ''}
        onChange={handleChange}
        onBlur={handleBlur}
        placeholder="Escribe observaciones sobre el rendimiento del alumno o grupo..."
        maxLength={MAX_CHARS}
        aria-label="Observaciones del reporte"
        rows={4}
      />

      <div className={styles.footer}>
        <span className={`${styles.charCount} ${isNearLimit ? styles.charCountWarning : ''}`}>
          {charCount}/{MAX_CHARS}
        </span>
        {saved && (
          <span className={styles.savedIndicator}>
            <Check size={14} weight="bold" />
            Guardado
          </span>
        )}
      </div>
    </div>
  );
}

ObservacionesPanel.propTypes = {
  observaciones: PropTypes.string.isRequired,
  onChange: PropTypes.func.isRequired,
  onSave: PropTypes.func.isRequired,
};
