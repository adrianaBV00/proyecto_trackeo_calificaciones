import { useState, useMemo, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import {
  Plus,
  CalendarBlank,
  Calendar,
} from '@phosphor-icons/react';
import {
  Button,
  Modal,
  ConfirmDialog,
  EmptyState,
  LoadingSpinner,
  Toast,
} from '../components/common';
import {
  CalendarMonthView,
  CalendarDayDetail,
  CalendarEventForm,
} from '../components/calendar';
import { useAppContext, useGroupContext } from '../context';
import { createEvent, updateEvent, deleteEvent, cleanupOrphanedEvents } from '../services';
import { db } from '../data/db.js';
import {
  TYPE_LABELS,
  TYPE_ICONS,
  FILTER_OPTIONS,
  getTypeColorCategory,
} from '../data/calendarTypes.js';
import styles from './CalendarScreen.module.css';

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
 * Obtiene la fecha del día siguiente.
 */
function getNextDay(dateStr) {
  const d = new Date(dateStr + 'T12:00:00');
  d.setDate(d.getDate() + 1);
  return formatDateKey(d);
}

/**
 * Obtiene el lunes de la próxima semana.
 */
function getNextWeekStart(dateStr) {
  const d = new Date(dateStr + 'T12:00:00');
  const day = d.getDay();
  const daysUntilNextMonday = day === 0 ? 1 : 8 - day;
  d.setDate(d.getDate() + daysUntilNextMonday);
  return formatDateKey(d);
}

/**
 * Obtiene el domingo de la próxima semana (fin del rango).
 */
function getNextWeekEnd(dateStr) {
  const start = getNextWeekStart(dateStr);
  const d = new Date(start + 'T12:00:00');
  d.setDate(d.getDate() + 6);
  return formatDateKey(d);
}

/**
 * Formatea fecha corta para las tarjetas de evento.
 */
function formatShortDate(dateStr) {
  const d = new Date(dateStr + 'T12:00:00');
  return d.toLocaleDateString('es-MX', { weekday: 'short', day: 'numeric', month: 'short' });
}

/**
 * Pantalla de Calendario.
 * Layout: Header compacto + filtro rápido + dos columnas.
 * Lado izquierdo: Calendario mensual + eventos del día seleccionado.
 * Lado derecho: Eventos de HOY, MAÑANA, y Próxima Semana.
 * Mobile: Eventos urgentes primero, calendario abajo.
 */
export default function CalendarScreen() {
  const { activeGroupId } = useAppContext();
  const { topics } = useGroupContext();
  const navigate = useNavigate();

  // Recalcular "hoy" cuando la ventana vuelve al foco (maestro deja tab abierto toda la noche)
  const [today, setToday] = useState(() => new Date());
  useEffect(() => {
    const refresh = () => setToday(new Date());
    window.addEventListener('focus', refresh);
    // También refrescar cada hora por si deja el tab activo
    const interval = setInterval(refresh, 60 * 60 * 1000);
    return () => { window.removeEventListener('focus', refresh); clearInterval(interval); };
  }, []);

  const todayKey = useMemo(() => formatDateKey(today), [today]);
  const tomorrowKey = useMemo(() => getNextDay(todayKey), [todayKey]);
  const nextWeekStart = useMemo(() => getNextWeekStart(todayKey), [todayKey]);
  const nextWeekEnd = useMemo(() => getNextWeekEnd(todayKey), [todayKey]);

  const [year, setYear] = useState(today.getFullYear());
  const [month, setMonth] = useState(today.getMonth());
  const [selectedDate, setSelectedDate] = useState(todayKey);
  const [activeFilter, setActiveFilter] = useState('todos');

  // Modal state
  const [showEventModal, setShowEventModal] = useState(false);
  const [editingEvent, setEditingEvent] = useState(null);
  const [prefilledDate, setPrefilledDate] = useState(null);
  const [formLoading, setFormLoading] = useState(false);

  // Delete confirmation
  const [deleteTarget, setDeleteTarget] = useState(null);

  // Toast
  const [toast, setToast] = useState(null);

  // Cleanup orphaned events on mount (one-time)
  useEffect(() => {
    cleanupOrphanedEvents().catch(() => {});
  }, []);

  // Mapa de temas
  const topicsMap = useMemo(() => {
    const map = {};
    (topics || []).forEach((t) => {
      map[t.id] = t.nombre;
    });
    return map;
  }, [topics]);

  // --- Reactive queries con useLiveQuery ---

  const monthEvents = useLiveQuery(
    async () => {
      if (!activeGroupId) return [];
      const monthStr = String(month + 1).padStart(2, '0');
      const startDate = `${year}-${monthStr}-01`;
      const endDate = `${year}-${monthStr}-31`;
      // Eventos del grupo activo
      const groupEvents = await db.eventosCalendario
        .where('[grupoId+fecha]')
        .between([activeGroupId, startDate], [activeGroupId, endDate], true, true)
        .toArray();
      // Eventos globales (ciclo escolar, periodos) con grupoId null
      const globalEvents = await db.eventosCalendario
        .where('fecha')
        .between(startDate, endDate, true, true)
        .and(e => e.grupoId === null || e.grupoId === undefined)
        .toArray();
      return [...groupEvents, ...globalEvents];
    },
    [activeGroupId, year, month],
    []
  );

  const dayEvents = useLiveQuery(
    async () => {
      if (!activeGroupId || !selectedDate) return [];
      const groupEvents = await db.eventosCalendario
        .where('[grupoId+fecha]')
        .equals([activeGroupId, selectedDate])
        .toArray();
      const globalEvents = await db.eventosCalendario
        .where('fecha')
        .equals(selectedDate)
        .and(e => e.grupoId === null || e.grupoId === undefined)
        .toArray();
      return [...groupEvents, ...globalEvents];
    },
    [activeGroupId, selectedDate],
    []
  );

  const todayEvents = useLiveQuery(
    async () => {
      if (!activeGroupId) return [];
      const groupEvents = await db.eventosCalendario
        .where('[grupoId+fecha]')
        .equals([activeGroupId, todayKey])
        .toArray();
      const globalEvents = await db.eventosCalendario
        .where('fecha')
        .equals(todayKey)
        .and(e => e.grupoId === null || e.grupoId === undefined)
        .toArray();
      return [...groupEvents, ...globalEvents];
    },
    [activeGroupId, todayKey],
    []
  );

  const tomorrowEvents = useLiveQuery(
    async () => {
      if (!activeGroupId) return [];
      const groupEvents = await db.eventosCalendario
        .where('[grupoId+fecha]')
        .equals([activeGroupId, tomorrowKey])
        .toArray();
      const globalEvents = await db.eventosCalendario
        .where('fecha')
        .equals(tomorrowKey)
        .and(e => e.grupoId === null || e.grupoId === undefined)
        .toArray();
      return [...groupEvents, ...globalEvents];
    },
    [activeGroupId, tomorrowKey],
    []
  );

  const nextWeekEvents = useLiveQuery(
    async () => {
      if (!activeGroupId) return [];
      const groupEvents = await db.eventosCalendario
        .where('[grupoId+fecha]')
        .between([activeGroupId, nextWeekStart], [activeGroupId, nextWeekEnd], true, true)
        .toArray();
      const globalEvents = await db.eventosCalendario
        .where('fecha')
        .between(nextWeekStart, nextWeekEnd, true, true)
        .and(e => e.grupoId === null || e.grupoId === undefined)
        .toArray();
      return [...groupEvents, ...globalEvents];
    },
    [activeGroupId, nextWeekStart, nextWeekEnd],
    []
  );

  // Filtrar eventos del panel derecho
  const filterEvents = (events) => {
    if (activeFilter === 'todos') return events;
    return events.filter(e => e.tipo === activeFilter);
  };

  const filteredToday = filterEvents(todayEvents);
  const filteredTomorrow = filterEvents(tomorrowEvents);
  const filteredNextWeek = filterEvents(nextWeekEvents);

  const totalUpcoming = todayEvents.length + tomorrowEvents.length + nextWeekEvents.length;

  // Loading state
  const isLoading = monthEvents === undefined;

  // --- Navigation ---

  function handlePrevMonth() {
    if (month === 0) {
      setMonth(11);
      setYear((y) => y - 1);
    } else {
      setMonth((m) => m - 1);
    }
  }

  function handleNextMonth() {
    if (month === 11) {
      setMonth(0);
      setYear((y) => y + 1);
    } else {
      setMonth((m) => m + 1);
    }
  }

  function handleSelectDate(dateKey) {
    setSelectedDate(dateKey);
  }

  // --- Event CRUD ---

  function handleAddEvent() {
    setEditingEvent(null);
    setPrefilledDate(null);
    setShowEventModal(true);
  }

  function handleAddEventForDate(date) {
    setEditingEvent(null);
    setPrefilledDate(date);
    setShowEventModal(true);
  }

  function handleEditEvent(event) {
    // Linked events (from Mis Actividades or Planeación) → navigate to source
    if (event.evaluacionId || event.asignatura) {
      if (event.evaluacionId) {
        // Navigate to Calificaciones (the evaluation exists there)
        navigate('/calificaciones');
      } else {
        navigate('/planeacion');
      }
      return;
    }
    setEditingEvent(event);
    setPrefilledDate(null);
    setShowEventModal(true);
  }

  function handleDeleteRequest(event) {
    // Linked events — redirect to source for deletion
    if (event.evaluacionId || event.asignatura) {
      const dest = event.evaluacionId ? '/mis-actividades' : '/planeacion';
      navigate(dest);
      return;
    }
    setDeleteTarget(event);
  }

  async function handleEventSubmit(data) {
    try {
      setFormLoading(true);

      if (editingEvent) {
        await updateEvent(editingEvent.id, data);
        setToast({ message: 'Evento actualizado', variant: 'success' });
      } else {
        await createEvent({ ...data, grupoId: activeGroupId });
        setToast({ message: 'Evento creado', variant: 'success' });
      }

      setShowEventModal(false);
      setEditingEvent(null);
      setPrefilledDate(null);
    } catch (error) {
      setToast({ message: error.message || 'Error al guardar', variant: 'error' });
    } finally {
      setFormLoading(false);
    }
  }

  async function handleDeleteConfirm() {
    if (!deleteTarget) return;
    try {
      setFormLoading(true);
      await deleteEvent(deleteTarget.id);
      setToast({ message: 'Evento eliminado', variant: 'success' });
      setDeleteTarget(null);
    } catch (error) {
      setToast({ message: error.message || 'Error al eliminar', variant: 'error' });
    } finally {
      setFormLoading(false);
    }
  }

  // --- Render event card ---

  function renderEventCard(event) {
    const TypeIcon = TYPE_ICONS[event.tipo] || CalendarBlank;
    const typeLabel = TYPE_LABELS[event.tipo] || event.tipo;
    const colorCat = getTypeColorCategory(event.tipo);

    return (
      <button
        key={event.id}
        className={styles.eventCard}
        onClick={() => handleEditEvent(event)}
        type="button"
        aria-label={`Editar ${event.nombre}`}
      >
        <div className={`${styles.eventIconCircle} ${styles[`iconBg_${colorCat}`]}`}>
          <TypeIcon size={20} weight="regular" />
        </div>
        <div className={styles.eventCardContent}>
          <span className={styles.eventCardName}>{event.nombre}</span>
          <span className={styles.eventCardDate}>{formatShortDate(event.fecha)}</span>
        </div>
        <span className={`${styles.eventTypeBadge} ${styles[`badge_${colorCat}`]}`}>
          {typeLabel}
        </span>
      </button>
    );
  }

  // --- No active group ---

  if (!activeGroupId) {
    return (
      <div className={styles.screen}>
        <EmptyState
          icon={CalendarBlank}
          title="Sin grupo activo"
          message="Selecciona un grupo para ver el calendario de actividades."
        />
      </div>
    );
  }

  if (isLoading) {
    return (
      <div className={styles.screen}>
        <LoadingSpinner label="Cargando calendario..." />
      </div>
    );
  }

  return (
    <div className={styles.screen}>
      {/* Header compacto */}
      <header className={styles.header}>
        <div className={styles.headerLeft}>
          <Calendar size={24} weight="bold" className={styles.headerIcon} />
          <div>
            <h1 className={styles.title}>Calendario</h1>
            <p className={styles.subtitle}>
              {totalUpcoming} {totalUpcoming === 1 ? 'evento próximo' : 'eventos próximos'}
            </p>
          </div>
        </div>
        <Button variant="primary" icon={Plus} onClick={handleAddEvent} className={styles.headerBtn}>
          Nuevo evento
        </Button>
      </header>

      {/* Filtro rápido */}
      <div className={styles.filterBar} role="tablist" aria-label="Filtrar por tipo">
        {FILTER_OPTIONS.map((opt) => (
          <button
            key={opt.value}
            className={`${styles.filterPill} ${activeFilter === opt.value ? styles.filterActive : ''}`}
            onClick={() => setActiveFilter(opt.value)}
            type="button"
            role="tab"
            aria-selected={activeFilter === opt.value}
          >
            {opt.label}
          </button>
        ))}
      </div>

      {/* Layout principal */}
      <div className={styles.content}>
        {/* Panel derecho en mobile va primero (order CSS) */}
        <aside className={styles.rightColumn} aria-label="Próximos eventos">
          <section className={styles.upcomingSection}>
            <h3 className={styles.upcomingSectionTitle}>
              <span className={`${styles.sectionDot} ${styles.dotHoy}`} />
              Hoy
            </h3>
            {filteredToday.length === 0 ? (
              <p className={styles.upcomingEmpty}>Sin eventos hoy</p>
            ) : (
              <div className={styles.upcomingList}>
                {filteredToday.map(renderEventCard)}
              </div>
            )}
          </section>

          <section className={styles.upcomingSection}>
            <h3 className={styles.upcomingSectionTitle}>
              <span className={`${styles.sectionDot} ${styles.dotManana}`} />
              Mañana
            </h3>
            {filteredTomorrow.length === 0 ? (
              <p className={styles.upcomingEmpty}>Sin eventos mañana</p>
            ) : (
              <div className={styles.upcomingList}>
                {filteredTomorrow.map(renderEventCard)}
              </div>
            )}
          </section>

          <section className={styles.upcomingSection}>
            <h3 className={styles.upcomingSectionTitle}>
              <span className={`${styles.sectionDot} ${styles.dotSemana}`} />
              Próxima semana
            </h3>
            {filteredNextWeek.length === 0 ? (
              <p className={styles.upcomingEmpty}>Sin eventos</p>
            ) : (
              <div className={styles.upcomingList}>
                {filteredNextWeek.map(renderEventCard)}
              </div>
            )}
          </section>
        </aside>

        {/* Lado izquierdo: Calendario + detalle */}
        <div className={styles.leftColumn}>
          <div className={styles.calendarPanel}>
            <CalendarMonthView
              year={year}
              month={month}
              events={monthEvents}
              selectedDate={selectedDate}
              onSelectDate={handleSelectDate}
              onPrevMonth={handlePrevMonth}
              onNextMonth={handleNextMonth}
            />
          </div>

          <div className={styles.detailPanel}>
            <CalendarDayDetail
              date={selectedDate}
              events={dayEvents}
              topicsMap={topicsMap}
              onEdit={handleEditEvent}
              onDelete={handleDeleteRequest}
              onAdd={handleAddEventForDate}
            />
          </div>
        </div>
      </div>

      {/* FAB mobile */}
      <button
        className={styles.fab}
        onClick={handleAddEvent}
        aria-label="Nuevo evento"
        type="button"
      >
        <Plus size={24} weight="bold" />
      </button>

      {/* Modal para crear/editar evento */}
      <Modal
        isOpen={showEventModal}
        onClose={() => { setShowEventModal(false); setEditingEvent(null); setPrefilledDate(null); }}
        title={editingEvent ? 'Editar evento' : 'Nuevo evento'}
      >
        <CalendarEventForm
          initialData={editingEvent}
          selectedDate={prefilledDate || selectedDate}
          onSubmit={handleEventSubmit}
          onCancel={() => { setShowEventModal(false); setEditingEvent(null); setPrefilledDate(null); }}
          loading={formLoading}
        />
      </Modal>

      {/* Confirmación de eliminar */}
      <ConfirmDialog
        isOpen={!!deleteTarget}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDeleteConfirm}
        title="Eliminar evento"
        message={
          <span>
            ¿Eliminar <strong>{deleteTarget?.nombre}</strong>? Esta acción no se puede deshacer.
          </span>
        }
        confirmText="Eliminar"
        cancelText="Cancelar"
        variant="danger"
        loading={formLoading}
      />

      {/* Toast */}
      {toast && (
        <Toast message={toast.message} variant={toast.variant} onDismiss={() => setToast(null)} />
      )}
    </div>
  );
}
