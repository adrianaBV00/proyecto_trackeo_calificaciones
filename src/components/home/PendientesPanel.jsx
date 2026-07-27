import PropTypes from 'prop-types';
import PendingGrades from './PendingGrades';
import MiniWeekCalendar from './MiniWeekCalendar';
import UpcomingEvents from './UpcomingEvents';
import styles from './PendientesPanel.module.css';

/**
 * Panel lateral combinado de pendientes, mini-calendario y próximos eventos.
 * Agrupa los tres componentes en una sola sección cohesiva para el panel
 * derecho del Panel de Inicio.
 *
 * - Pendientes: máx 8 evaluaciones con nombre, tema y conteo (Req 15.1, 15.4, 15.5, 15.6)
 * - Mini-calendario: 7 días de la semana con indicador de eventos (Req 15.2)
 * - Próximos eventos: máx 5 eventos en los próximos 7 días (Req 15.3)
 */
export default function PendientesPanel({ pendientes, eventDates, events, hasGroup }) {
  return (
    <div className={styles.panel} aria-label="Panel de pendientes y calendario">
      <PendingGrades evaluations={pendientes} hasGroup={hasGroup} />
      <MiniWeekCalendar eventDates={eventDates} />
      <UpcomingEvents events={events} />
    </div>
  );
}

PendientesPanel.propTypes = {
  /** Evaluaciones pendientes por calificar (máx 8) */
  pendientes: PropTypes.arrayOf(
    PropTypes.shape({
      id: PropTypes.string.isRequired,
      nombre: PropTypes.string.isRequired,
      tema: PropTypes.string.isRequired,
      temaId: PropTypes.string,
      pendientes: PropTypes.number.isRequired,
      total: PropTypes.number.isRequired,
    })
  ).isRequired,
  /** Fechas con eventos en formato YYYY-MM-DD para el mini-calendario */
  eventDates: PropTypes.arrayOf(PropTypes.string),
  /** Próximos eventos (máx 5) */
  events: PropTypes.arrayOf(
    PropTypes.shape({
      id: PropTypes.string.isRequired,
      nombre: PropTypes.string.isRequired,
      fecha: PropTypes.string.isRequired,
      tipo: PropTypes.string.isRequired,
    })
  ).isRequired,
  /** Indica si hay un grupo activo seleccionado */
  hasGroup: PropTypes.bool.isRequired,
};
