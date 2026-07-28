import { useState } from 'react';
import PropTypes from 'prop-types';
import { CalendarBlank, CaretLeft, CaretRight } from '@phosphor-icons/react';
import styles from './MiniWeekCalendar.module.css';

const DAYS_SHORT = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];
const MONTHS = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'];

/**
 * Obtiene los días de la semana dado un offset.
 */
function getWeekDays(weekOffset = 0) {
  const today = new Date();
  const startOfWeek = new Date(today);
  startOfWeek.setDate(today.getDate() - today.getDay() + (weekOffset * 7));

  const days = [];
  for (let i = 0; i < 7; i++) {
    const d = new Date(startOfWeek);
    d.setDate(startOfWeek.getDate() + i);
    days.push({
      date: d,
      day: d.getDate(),
      dayName: DAYS_SHORT[d.getDay()],
      isToday: d.toDateString() === today.toDateString(),
      dateStr: d.toISOString().split('T')[0],
    });
  }
  return days;
}

/**
 * Mini calendario semanal con navegación entre semanas.
 * Muestra puntos en los días que tienen eventos.
 */
export default function MiniWeekCalendar({ eventDates }) {
  const [weekOffset, setWeekOffset] = useState(0);
  const weekDays = getWeekDays(weekOffset);
  const weekLabel = `${weekDays[0].day} - ${weekDays[6].day} ${MONTHS[weekDays[0].date.getMonth()]}`;
  const eventSet = new Set(eventDates || []);

  return (
    <div className={styles.card}>
      <div className={styles.header}>
        <CalendarBlank size={20} weight="bold" color="var(--color-primario)" />
        <h3 className={styles.title}>Semana</h3>
        <div className={styles.nav}>
          <button
            className={styles.navBtn}
            onClick={() => setWeekOffset(w => w - 1)}
            aria-label="Semana anterior"
            type="button"
          >
            <CaretLeft size={16} weight="bold" />
          </button>
          <span className={styles.label}>{weekLabel}</span>
          <button
            className={styles.navBtn}
            onClick={() => setWeekOffset(w => w + 1)}
            aria-label="Semana siguiente"
            type="button"
          >
            <CaretRight size={16} weight="bold" />
          </button>
        </div>
      </div>
      <div className={styles.grid}>
        {weekDays.map((d) => (
          <div
            key={d.dateStr}
            className={`${styles.day} ${d.isToday ? styles.dayToday : ''}`}
          >
            <span className={styles.dayName}>{d.dayName}</span>
            <span className={styles.dayNumber}>{d.day}</span>
            {eventSet.has(d.dateStr) && <span className={styles.eventDot} />}
          </div>
        ))}
      </div>
    </div>
  );
}

MiniWeekCalendar.propTypes = {
  eventDates: PropTypes.arrayOf(PropTypes.string),
};
