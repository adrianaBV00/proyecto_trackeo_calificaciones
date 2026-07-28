import { useMemo } from 'react';
import PropTypes from 'prop-types';
import { CaretLeft, CaretRight } from '@phosphor-icons/react';
import styles from './CalendarMonthView.module.css';

const WEEKDAYS = ['lun', 'mar', 'mié', 'jue', 'vie', 'sáb', 'dom'];

/**
 * Obtiene el color del dot según el tipo de evento.
 */
function getEventDotClass(tipo) {
  if (tipo === 'evaluacion' || tipo === 'examen') return styles.dotPrimario;
  if (tipo === 'entrega') return styles.dotAlerta;
  if (tipo === 'no_clases') return styles.dotPeligro;
  return styles.dotAcento;
}

/**
 * Genera los días de un mes para la cuadrícula del calendario.
 */
function getCalendarDays(year, month) {
  const firstDay = new Date(year, month, 1);
  const lastDay = new Date(year, month + 1, 0);

  let startDayOfWeek = firstDay.getDay() - 1;
  if (startDayOfWeek < 0) startDayOfWeek = 6;

  const days = [];

  const prevMonthLastDay = new Date(year, month, 0).getDate();
  for (let i = startDayOfWeek - 1; i >= 0; i--) {
    const day = prevMonthLastDay - i;
    const date = new Date(year, month - 1, day);
    days.push({ date, day, isCurrentMonth: false });
  }

  for (let day = 1; day <= lastDay.getDate(); day++) {
    const date = new Date(year, month, day);
    days.push({ date, day, isCurrentMonth: true });
  }

  const remaining = 7 - (days.length % 7);
  if (remaining < 7) {
    for (let day = 1; day <= remaining; day++) {
      const date = new Date(year, month + 1, day);
      days.push({ date, day, isCurrentMonth: false });
    }
  }

  return days;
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
 * Vista mensual del calendario con navegación entre meses.
 * Soporta eventos multi-día (fechaFin) mostrando dots en todos los días del rango.
 */
export default function CalendarMonthView({
  year,
  month,
  events,
  selectedDate,
  onSelectDate,
  onPrevMonth,
  onNextMonth,
}) {
  const days = useMemo(() => getCalendarDays(year, month), [year, month]);

  // Indexar eventos por fecha, incluyendo rango multi-día
  const eventsByDate = useMemo(() => {
    const map = {};
    (events || []).forEach((event) => {
      const start = event.fecha;
      const end = event.fechaFin || event.fecha;

      // Iterar cada día del rango
      const startDate = new Date(start + 'T12:00:00');
      const endDate = new Date(end + 'T12:00:00');
      const current = new Date(startDate);

      while (current <= endDate) {
        const key = formatDateKey(current);
        if (!map[key]) map[key] = [];
        map[key].push(event);
        current.setDate(current.getDate() + 1);
      }
    });
    return map;
  }, [events]);

  const todayKey = formatDateKey(new Date());

  const monthName = new Date(year, month).toLocaleString('es-MX', {
    month: 'long',
    year: 'numeric',
  });

  return (
    <div className={styles.container}>
      <nav className={styles.navigation} aria-label="Navegación de meses">
        <button
          className={styles.navButton}
          onClick={onPrevMonth}
          aria-label="Mes anterior"
          type="button"
        >
          <CaretLeft size={24} weight="bold" />
        </button>
        <h2 className={styles.monthLabel}>{monthName}</h2>
        <button
          className={styles.navButton}
          onClick={onNextMonth}
          aria-label="Mes siguiente"
          type="button"
        >
          <CaretRight size={24} weight="bold" />
        </button>
      </nav>

      <div className={styles.grid} role="grid" aria-label="Calendario mensual">
        {WEEKDAYS.map((day) => (
          <div key={day} className={styles.weekdayHeader} role="columnheader">
            {day}
          </div>
        ))}

        {days.map((dayInfo, index) => {
          const dateKey = formatDateKey(dayInfo.date);
          const isToday = dateKey === todayKey;
          const isSelected = dateKey === selectedDate;
          const dayEvents = eventsByDate[dateKey] || [];
          const hasNoClases = dayEvents.some(e => e.tipo === 'no_clases');

          const cellClasses = [
            styles.dayCell,
            !dayInfo.isCurrentMonth && styles.otherMonth,
            isToday && styles.today,
            isSelected && styles.selected,
            hasNoClases && styles.noClasesDay,
          ]
            .filter(Boolean)
            .join(' ');

          return (
            <button
              key={index}
              className={cellClasses}
              onClick={() => onSelectDate(dateKey)}
              aria-label={`${dayInfo.day} de ${monthName}${dayEvents.length > 0 ? `, ${dayEvents.length} evento${dayEvents.length > 1 ? 's' : ''}` : ''}`}
              aria-pressed={isSelected}
              type="button"
            >
              <span className={styles.dayNumber}>{dayInfo.day}</span>
              {dayEvents.length > 0 && (
                <div className={styles.eventDots}>
                  {dayEvents.slice(0, 3).map((evt, i) => (
                    <span
                      key={i}
                      className={`${styles.eventDot} ${getEventDotClass(evt.tipo)}`}
                      aria-hidden="true"
                    />
                  ))}
                </div>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}

CalendarMonthView.propTypes = {
  year: PropTypes.number.isRequired,
  month: PropTypes.number.isRequired,
  events: PropTypes.array.isRequired,
  selectedDate: PropTypes.string,
  onSelectDate: PropTypes.func.isRequired,
  onPrevMonth: PropTypes.func.isRequired,
  onNextMonth: PropTypes.func.isRequired,
};
