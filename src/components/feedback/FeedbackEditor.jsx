import { useState, useEffect } from 'react';
import PropTypes from 'prop-types';
import { PencilSimple } from '@phosphor-icons/react';
import { LIMITS } from '../../data/constants.js';
import styles from './FeedbackEditor.module.css';

/**
 * Editor de retroalimentación con textarea editable.
 * Muestra contador de caracteres y limita a 1000 caracteres.
 */
export default function FeedbackEditor({ initialContent, onContentChange }) {
  const [content, setContent] = useState(initialContent || '');
  const maxLength = LIMITS.MAX_FEEDBACK_LENGTH;

  useEffect(() => {
    setContent(initialContent || '');
  }, [initialContent]);

  function handleChange(e) {
    const value = e.target.value;
    if (value.length <= maxLength) {
      setContent(value);
      onContentChange(value);
    }
  }

  const charCount = content.length;
  const isNearLimit = charCount >= maxLength * 0.9;

  return (
    <div className={styles.container}>
      <label className={styles.label} htmlFor="feedback-editor">
        <PencilSimple size={18} weight="regular" aria-hidden="true" />
        Editar retroalimentación
      </label>

      <textarea
        id="feedback-editor"
        className={styles.textarea}
        value={content}
        onChange={handleChange}
        maxLength={maxLength}
        rows={6}
        placeholder="Escribe o edita la retroalimentación aquí..."
        aria-describedby="feedback-char-count"
      />

      <div
        id="feedback-char-count"
        className={`${styles.charCount} ${isNearLimit ? styles.charCountWarning : ''}`}
        aria-live="polite"
      >
        {charCount} / {maxLength} caracteres
      </div>
    </div>
  );
}

FeedbackEditor.propTypes = {
  initialContent: PropTypes.string,
  onContentChange: PropTypes.func.isRequired,
};
