import { useState, useEffect } from 'react';
import PropTypes from 'prop-types';
import { ClockCounterClockwise, Copy, WhatsappLogo, FilePdf } from '@phosphor-icons/react';
import { EmptyState, LoadingSpinner } from '../common';
import { getHistory } from '../../services';
import { SHARE_METHODS } from '../../data/constants.js';
import styles from './FeedbackHistory.module.css';

/**
 * Muestra las últimas 20 retroalimentaciones enviadas de un estudiante.
 * Incluye fecha de envío y método de compartición.
 */
export default function FeedbackHistory({ studentId }) {
  const [history, setHistory] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (!studentId) {
      setHistory([]);
      return;
    }

    async function loadHistory() {
      try {
        setLoading(true);
        setError(null);
        const data = await getHistory(studentId);
        setHistory(data);
      } catch (err) {
        setError(err.message || 'Error al cargar historial');
      } finally {
        setLoading(false);
      }
    }

    loadHistory();
  }, [studentId]);

  function getMethodIcon(method) {
    switch (method) {
      case SHARE_METHODS.CLIPBOARD:
        return <Copy size={16} weight="regular" aria-label="Portapapeles" />;
      case SHARE_METHODS.WHATSAPP:
        return <WhatsappLogo size={16} weight="regular" aria-label="WhatsApp" />;
      case SHARE_METHODS.PDF:
        return <FilePdf size={16} weight="regular" aria-label="PDF" />;
      default:
        return null;
    }
  }

  function getMethodLabel(method) {
    switch (method) {
      case SHARE_METHODS.CLIPBOARD:
        return 'Portapapeles';
      case SHARE_METHODS.WHATSAPP:
        return 'WhatsApp';
      case SHARE_METHODS.PDF:
        return 'PDF';
      default:
        return method;
    }
  }

  function formatDate(isoDate) {
    try {
      const date = new Date(isoDate);
      return date.toLocaleDateString('es-MX', {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      });
    } catch {
      return isoDate;
    }
  }

  if (loading) {
    return <LoadingSpinner label="Cargando historial..." />;
  }

  if (error) {
    return (
      <p className={styles.error} role="alert">
        {error}
      </p>
    );
  }

  if (!studentId || history.length === 0) {
    return (
      <EmptyState
        icon={ClockCounterClockwise}
        title="Sin historial"
        message="Aún no se ha compartido retroalimentación para este estudiante."
      />
    );
  }

  return (
    <div className={styles.container}>
      <h3 className={styles.title}>
        <ClockCounterClockwise size={20} weight="regular" aria-hidden="true" />
        Historial de retroalimentación
      </h3>

      <ul className={styles.list} aria-label="Historial de retroalimentaciones">
        {history.map((entry) => (
          <li key={entry.id} className={styles.item}>
            <div className={styles.itemHeader}>
              <span className={styles.date}>{formatDate(entry.fechaEnvio)}</span>
              <span className={styles.method}>
                {getMethodIcon(entry.metodoComparticion)}
                {getMethodLabel(entry.metodoComparticion)}
              </span>
            </div>
            <p className={styles.content}>{entry.contenido}</p>
          </li>
        ))}
      </ul>
    </div>
  );
}

FeedbackHistory.propTypes = {
  studentId: PropTypes.string,
};
