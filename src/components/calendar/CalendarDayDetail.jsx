import PropTypes from 'prop-types';
import { PencilSimple, Trash, CalendarBlank, Plus } from '@phosphor-icons/react';
import { TYPE_LABELS, getTypeColorCategory } from '../../data/calendarTypes.js';
import styles from './CalendarDayDetail.module.css';

/**
 * Obtiene la clase de color de la barra lateral según el tipo de evento.
 */
function getStripeClass(tipo) {
  const cat = getTypeColorCategory(tipo);
  if (cat === 'primario') return styles.stripePrimario;
  if (cat === 'alerta') return styles.stripeAlerta;
  if (cat === 'peligro') return styles.stripePeligro;
  return styles.stripeAcento;
}

/**
 * Obtiene la clase del badge de tipo.
 */
function getTypeClass(tipo) {
  const cat = getTypeColorCategory(tipo);
  if (cat === 'primario') return styles.typePrimario;
  if (cat === 'alerta') return styles.typeAlerta;
  if (cat === 'peligro') return styles.typePeligro;
  return styles.typeAcento;
}

/**
 * Detalle de eventos por fecha con botón para agregar.
 * Muestra nombre, tipo, tema asociado y hora de cada evento.
 */
export default function CalendarDayDetail({
  date,
  events,
  topicsMap,
  onEdit,
  onDelete,
  onAdd,
}) {
  const dateObj = date ? new Date(date + 'T12:00:00') : null;
  const formattedDate = dateObj
    ? dateObj.toLocaleDateString('es-MX', {
        weekday: 'long',
        day: 'numeric',
        month: 'long',
      })
    : '';

  if (!date) {
    return (
      <div className={styles.container}>
        <p className={styles.emptyHint}>Selecciona un día del calendario</p>
      </div>
    );
  }

  return (
    <div className={styles.container}>
      <div className={styles.header}>
        <h3 className={styles.dateTitle}>{formattedDate}</h3>
        {onAdd && (
          <button
            className={styles.addButton}
            onClick={() => onAdd(date)}
            type="button"
            aria-label="Agregar evento en este día"
          >
            <Plus size={18} weight="bold" />
            Agregar
          </button>
        )}
      </div>

      {events.length === 0 ? (
        <p className={styles.emptyDay}>Sin eventos este día</p>
      ) : (
        <div className={styles.eventsList} role="list" aria-label="Eventos del día">
          {events.map((event) => {
            const topicName = event.temaId && topicsMap?.[event.temaId]
              ? topicsMap[event.temaId]
              : null;

            // Evento vinculado: creado desde Mis Actividades o Planeación — solo lectura
            const isLinked = !!(event.evaluacionId || event.asignatura);
            const originLabel = event.evaluacionId
              ? 'Mis Actividades'
              : event.asignatura
                ? `Planeación (${event.asignatura})`
                : null;

            return (
              <div key={event.id} className={styles.eventCard} role="listitem">
                <div
                  className={`${styles.colorStripe} ${getStripeClass(event.tipo)}`}
                  aria-hidden="true"
                />
                <div className={styles.eventContent}>
                  <h4 className={styles.eventName}>{event.nombre}</h4>
                  <div className={styles.eventMeta}>
                    <span className={`${styles.eventType} ${getTypeClass(event.tipo)}`}>
                      {TYPE_LABELS[event.tipo] || event.tipo}
                    </span>
                    {topicName && (
                      <span className={styles.eventTopic}>📚 {topicName}</span>
                    )}
                    {event.hora && (
                      <span className={styles.eventTime}>🕐 {event.hora}</span>
                    )}
                    {event.descripcion && (
                      <span className={styles.eventDesc}>{event.descripcion}</span>
                    )}
                    {isLinked && (
                      <span className={styles.linkedBadge}>🔗 Edita en {originLabel}</span>
                    )}
                  </div>
                </div>
                <div className={styles.eventActions}>
                  {!isLinked && (
                    <>
                      <button
                        className={styles.actionButton}
                        onClick={() => onEdit(event)}
                        aria-label={`Editar ${event.nombre}`}
                        type="button"
                      >
                        <PencilSimple size={18} weight="regular" />
                      </button>
                      <button
                        className={`${styles.actionButton} ${styles.deleteButton}`}
                        onClick={() => onDelete(event)}
                        aria-label={`Eliminar ${event.nombre}`}
                        type="button"
                      >
                        <Trash size={18} weight="regular" />
                      </button>
                    </>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

CalendarDayDetail.propTypes = {
  date: PropTypes.string,
  events: PropTypes.array.isRequired,
  topicsMap: PropTypes.object,
  onEdit: PropTypes.func.isRequired,
  onDelete: PropTypes.func.isRequired,
  onAdd: PropTypes.func,
};
