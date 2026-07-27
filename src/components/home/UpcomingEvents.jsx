import PropTypes from 'prop-types';
import { CalendarBlank } from '@phosphor-icons/react';
import styles from './UpcomingEvents.module.css';

/**
 * Panel de próximos eventos del calendario.
 * Muestra una lista de los siguientes eventos con fecha y tipo.
 */
export default function UpcomingEvents({ events }) {
  return (
    <div className={styles.card}>
      <div className={styles.header}>
        <CalendarBlank size={20} weight="bold" color="var(--color-peligro)" />
        <h3 className={styles.title}>Próximos eventos</h3>
      </div>
      <div className={styles.content}>
        {events.length === 0 ? (
          <p className={styles.emptyText}>No hay eventos próximos</p>
        ) : (
          <ul className={styles.list}>
            {events.map((ev) => (
              <li key={ev.id} className={styles.item}>
                <span className={styles.date}>
                  {new Date(ev.fecha + 'T12:00:00').toLocaleDateString('es-MX', { day: 'numeric', month: 'short' })}
                </span>
                <div className={styles.info}>
                  <span className={styles.name}>{ev.nombre}</span>
                  <span className={styles.type}>{ev.tipo}</span>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

UpcomingEvents.propTypes = {
  events: PropTypes.arrayOf(
    PropTypes.shape({
      id: PropTypes.string.isRequired,
      nombre: PropTypes.string.isRequired,
      fecha: PropTypes.string.isRequired,
      tipo: PropTypes.string.isRequired,
    })
  ).isRequired,
};
