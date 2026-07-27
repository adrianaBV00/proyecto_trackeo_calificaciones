import { useState } from 'react';
import PropTypes from 'prop-types';
import { Sparkle } from '@phosphor-icons/react';
import { Button, LoadingSpinner } from '../common';
import { generateFeedback } from '../../services';
import styles from './FeedbackGenerator.module.css';

/**
 * Componente para generar retroalimentación personalizada de un estudiante.
 * Muestra botón para generar y el resultado cuando está disponible.
 */
export default function FeedbackGenerator({ studentId, hasGrades, onGenerated }) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  async function handleGenerate() {
    if (!studentId || !hasGrades) return;

    try {
      setLoading(true);
      setError(null);
      const result = await generateFeedback(studentId);
      onGenerated(result);
    } catch (err) {
      setError(err.message || 'Error al generar retroalimentación');
    } finally {
      setLoading(false);
    }
  }

  if (!hasGrades) {
    return (
      <div className={styles.noData} role="status">
        <p className={styles.noDataText}>
          Este estudiante no tiene calificaciones registradas. No es posible generar retroalimentación.
        </p>
      </div>
    );
  }

  return (
    <div className={styles.container}>
      <Button
        variant="primary"
        icon={Sparkle}
        onClick={handleGenerate}
        disabled={loading || !studentId}
        aria-label="Generar retroalimentación"
      >
        {loading ? 'Generando...' : 'Generar retroalimentación'}
      </Button>

      {loading && (
        <div className={styles.loading}>
          <LoadingSpinner label="Analizando calificaciones..." />
        </div>
      )}

      {error && (
        <p className={styles.error} role="alert">
          {error}
        </p>
      )}
    </div>
  );
}

FeedbackGenerator.propTypes = {
  studentId: PropTypes.string,
  hasGrades: PropTypes.bool.isRequired,
  onGenerated: PropTypes.func.isRequired,
};
