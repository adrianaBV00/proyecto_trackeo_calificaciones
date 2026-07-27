import { useMemo } from 'react';
import PropTypes from 'prop-types';
import { CaretLeft, CaretRight } from '@phosphor-icons/react';
import styles from './CalendarWeekList.module.css';

const DAY_NAMES = ['lun', 'mar', 'mié', 'jue', 'vie', 'sáb', 'dom'];

/**
 * Obtiene la clase de color según el tipo de evento.
 */
function getColorClass(tipo) {
  if (tipo === 'evaluacion' || tipo === 'examen') return styles.colorPrimario;
  if (tipo === 'entrega') return styles.colorAlerta;
  return styles.colorAcento;
}

/**
 * Formatea una fecha como YYYY-MM-DD.
 */
function formatDateKey(date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/**
 * Obtiene el lunes de la semana que contiene la fecha dada.
 */
function getMonday(date) {
  const d = new Date(date);
  const day = d.getDay();
  const diff = day === 0 ? -6 : 1 - day;
  d.setDate(d.getDate() + diff);
  return d;
}

/**
 * Vista semanal del calendario (alternativa para mobile < 768px).
 * Muestra los 7 días de la semana en formato de lista vertical con eventos.
 */
export default function CalendarWeekList({
  weekStartDate,
  events,
  selectedDate,
  onSelectDate,
  onPrevWeek,
  onNextWeek,
}) {
  const weekDays = useMemo(() => {
    const monday = getMonday(new Date(weekStartDate));
    const days = [];
    for (let i = 0; i < 7; i++) {
      const date = new Date(monday);
      date.setDate(monday.getDate() + i);
      days.push({
        date,
        dateKey: formatDateKey(date),
        dayName: DAY_NAMES[i],
        dayNumber: date.getDate(),
      });
    }
    return days;
  }, [weekStartDate]);

  // Indexar eventos por fecha
  const eventsByDate = useMemo(() => {
    const map = {};
    (events || []).forEach((event) => {
      if (!map[event.fecha]) map[event.fecha] = [];
      map[event.fecha].push(event);
    });
    return map;
  }, [events]);

  const todayKey = formatDateKey(new Date());

  // Label para la navegación
  const startLabel = weekDays[0]?.date.toLocaleDateString('es-MX', {
    day: 'numeric',
    month: 'short',
  });
  const endLabel = weekDays[6]?.date.toLocaleDateString('es-MX', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });

  return (
    <div className={styles.container}>
      <nav className={styles.navigation} aria-label="Navegación semanal">
        <button
          className={styles.navButton}
          onClick={onPrevWeek}
          aria-label="Semana anterior"
          type="button"
        >
          <CaretLeft size={24} weight="bold" />
        </button>
        <span className={styles.weekLabel}>
          {startLabel} — {endLabel}
        </span>
        <button
          className={styles.navButton}
          onClick={onNextWeek}
          aria-label="Semana siguiente"
          type="button"
        >
          <CaretRight size={24} weight="bold" />
        </button>
      </nav>

      <div className={styles.daysList} role="list" aria-label="Días de la semana">
        {weekDays.map((dayInfo) => {
          const dayEvents = eventsByDate[dayInfo.dateKey] || [];
          const isToday = dayInfo.dateKey === todayKey;
          const isSelected = dayInfo.dateKey === selectedDate;

          const itemClasses = [
            styles.dayItem,
            isToday && styles.dayItemToday,
            isSelected && styles.dayItemSelected,
          ]
            .filter(Boolean)
            .join(' ');

          return (
            <button
              key={dayInfo.dateKey}
              className={itemClasses}
              onClick={() => onSelectDate(dayInfo.dateKey)}
              aria-label={`${dayInfo.dayName} ${dayInfo.dayNumber}${dayEvents.length > 0 ? `, ${dayEvents.length} evento${dayEvents.length > 1 ? 's' : ''}` : ''}`}
              aria-pressed={isSelected}
              type="button"
              role="listitem"
            >
              <div className={styles.dateInfo}>
                <span className={styles.dayName}>{dayInfo.dayName}</span>
                <span className={styles.dayNumber}>{dayInfo.dayNumber}</span>
              </div>
              <div className={styles.eventsPreview}>
                {dayEvents.length > 0 ? (
                  dayEvents.slice(0, 3).map((evt, i) => (
                    <div key={i} className={styles.eventChip}>
                      <span
                        className={`${styles.eventColorBar} ${getColorClass(evt.tipo)}`}
                        aria-hidden="true"
                      />
                      <span>{evt.nombre}</span>
                    </div>
                  ))
                ) : (
                  <span className={styles.noEvents}>Sin eventos</span>
                )}
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}

CalendarWeekList.propTypes = {
  weekStartDate: PropTypes.string.isRequired,
  events: PropTypes.array.isRequired,
  selectedDate: PropTypes.string,
  onSelectDate: PropTypes.func.isRequired,
  onPrevWeek: PropTypes.func.isRequired,
  onNextWeek: PropTypes.func.isRequired,
};
