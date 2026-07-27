import { useNavigate } from 'react-router-dom';
import PropTypes from 'prop-types';
import { CalendarCheck, Clock, Warning, CheckCircle, Hourglass, CalendarBlank } from '@phosphor-icons/react';
import styles from './MiDiaTimeline.module.css';

/**
 * Mapea un estado del timeline al icono y clase CSS correspondiente.
 */
function getStatusDisplay(estado) {
  switch (estado) {
    case 'completado':
      return { icon: <CheckCircle size={18} weight="fill" />, label: '✓', className: styles.statusCompletado };
    case 'pendiente':
      return { icon: <Hourglass size={18} weight="fill" />, label: '⏳', className: styles.statusPendiente };
    case 'atrasado':
    case 'parcial':
      return { icon: <Warning size={18} weight="fill" />, label: '⚠', className: styles.statusAtrasado };
    case 'evento':
      return { icon: <CalendarBlank size={18} weight="fill" />, label: '📅', className: styles.statusEvento };
    default:
      return { icon: <Clock size={18} />, label: '', className: styles.statusDefault };
  }
}

/**
 * Vista "Mi día" consolidada — Timeline vertical con actividades del día
 * y sección de pendientes al final.
 * @param {{ items: Array, pendientes: Array, loading: boolean }} props
 */
export default function MiDiaTimeline({ items, pendientes, loading }) {
  const navigate = useNavigate();

  if (loading) {
    return (
      <div className={styles.container}>
        <div className={styles.header}>
          <CalendarCheck size={20} weight="bold" />
          <h3 className={styles.title}>Mi día</h3>
        </div>
        <p className={styles.loadingText}>Cargando...</p>
      </div>
    );
  }

  const hasContent = items.length > 0 || pendientes.length > 0;

  return (
    <div className={styles.container} role="region" aria-label="Resumen del día">
      <div className={styles.header}>
        <CalendarCheck size={20} weight="bold" />
        <h3 className={styles.title}>Mi día</h3>
      </div>

      {!hasContent && (
        <p className={styles.emptyText}>
          Selecciona un grupo para ver tu día
        </p>
      )}

      {/* Timeline vertical */}
      {items.length > 0 && (
        <ol className={styles.timeline} aria-label="Línea de tiempo del día">
          {items.map((item) => {
            const status = getStatusDisplay(item.estado);
            return (
              <li key={item.id} className={styles.timelineItem}>
                <span className={styles.timelineHora} aria-label={`Hora: ${item.hora}`}>
                  {item.hora}
                </span>
                <div className={styles.timelineLine}>
                  <span className={`${styles.timelineDot} ${status.className}`} aria-hidden="true">
                    {status.icon}
                  </span>
                </div>
                <button
                  type="button"
                  className={styles.timelineContent}
                  onClick={() => navigate(item.path)}
                  aria-label={`${item.titulo} — ${item.estado}`}
                >
                  <span className={styles.timelineTitulo}>{item.titulo}</span>
                  <span className={styles.timelineDesc}>{item.descripcion}</span>
                  <span className={`${styles.timelineEstado} ${status.className}`}>
                    {status.label} {item.estado}
                  </span>
                </button>
              </li>
            );
          })}
        </ol>
      )}

      {/* Sección Pendientes */}
      {pendientes.length > 0 && (
        <div className={styles.pendientesSection}>
          <h4 className={styles.pendientesTitle}>
            <Warning size={16} weight="bold" />
            Pendientes
          </h4>
          <ul className={styles.pendientesList}>
            {pendientes.map((p) => (
              <li key={p.id} className={styles.pendienteItem}>
                <button
                  type="button"
                  className={styles.pendienteBtn}
                  onClick={() => navigate(p.path)}
                  aria-label={`${p.titulo} — ${p.descripcion}`}
                >
                  <span className={styles.pendienteNombre}>{p.titulo}</span>
                  <span className={styles.pendienteDesc}>{p.descripcion}</span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

MiDiaTimeline.propTypes = {
  items: PropTypes.arrayOf(PropTypes.shape({
    id: PropTypes.string.isRequired,
    hora: PropTypes.string.isRequired,
    titulo: PropTypes.string.isRequired,
    descripcion: PropTypes.string,
    estado: PropTypes.string.isRequired,
    path: PropTypes.string.isRequired,
  })).isRequired,
  pendientes: PropTypes.arrayOf(PropTypes.shape({
    id: PropTypes.string.isRequired,
    titulo: PropTypes.string.isRequired,
    descripcion: PropTypes.string,
    path: PropTypes.string.isRequired,
  })).isRequired,
  loading: PropTypes.bool,
};

MiDiaTimeline.defaultProps = {
  loading: false,
};
