import { useState, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import {
  CalendarBlank,
  CaretLeft,
  CaretRight,
  WarningCircle,
  UsersThree,
  Plus,
  PencilSimple,
  Trash,
} from '@phosphor-icons/react';
import { useGroupContext } from '../context/GroupContext.jsx';
import { useAppContext } from '../context';
import { Modal, ConfirmDialog, Toast } from '../components/common';
import { PlaneacionEventForm } from '../components/planeacion';
import { useCreateEvaluation } from '../hooks/useCreateEvaluation.js';
import { deleteEvent } from '../services';
import { db } from '../data/db.js';
import { DIAS_SEMANA } from '../data/constants.js';
import styles from './PlaneacionSemanalScreen.module.css';

const DIAS_LABELS = {
  lunes: 'Lunes',
  martes: 'Martes',
  miercoles: 'Miércoles',
  jueves: 'Jueves',
  viernes: 'Viernes',
};

const DIAS_LABELS_CORTO = {
  lunes: 'Lun',
  martes: 'Mar',
  miercoles: 'Mié',
  jueves: 'Jue',
  viernes: 'Vie',
};

/**
 * Obtiene la fecha del lunes de la semana que contiene la fecha dada.
 */
function obtenerLunesDeSemana(date) {
  const d = new Date(date);
  const day = d.getDay();
  const diff = day === 0 ? -6 : 1 - day;
  d.setDate(d.getDate() + diff);
  return d.toISOString().split('T')[0];
}

function formatearFechaCorta(fechaISO) {
  const [, mes, dia] = fechaISO.split('-');
  return `${dia}/${mes}`;
}

function obtenerViernes(lunesISO) {
  const d = new Date(lunesISO + 'T12:00:00');
  d.setDate(d.getDate() + 4);
  return d.toISOString().split('T')[0];
}

function obtenerFechasSemana(lunesISO) {
  const fechas = [];
  for (let i = 0; i < 5; i++) {
    const d = new Date(lunesISO + 'T12:00:00');
    d.setDate(d.getDate() + i);
    fechas.push(d.toISOString().split('T')[0]);
  }
  return fechas;
}

function formatDateKey(date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/**
 * Pantalla de Planeación Semanal.
 * Desktop: Cuadrícula con asignaturas en filas y días Lun-Vie en columnas.
 * Mobile: Tabs de día + lista vertical de asignaturas con eventos.
 */
export default function PlaneacionSemanalScreen() {
  const { group } = useGroupContext();
  const { activeGroupId } = useAppContext();

  // Hook de creación de evaluación — usado por el bridge del formulario
  const { submitEvaluation } = useCreateEvaluation();

  const [fechaSemana, setFechaSemana] = useState(() => obtenerLunesDeSemana(new Date()));
  const [toast, setToast] = useState(null);
  const [formLoading, setFormLoading] = useState(false);
  const [mobileDay, setMobileDay] = useState(0); // 0=lun, 1=mar...

  // Modal state
  const [showEventModal, setShowEventModal] = useState(false);
  const [editingEvent, setEditingEvent] = useState(null);
  const [prefilledData, setPrefilledData] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);

  const todayKey = formatDateKey(new Date());

  // Asignaturas desde config o catálogo
  const asignaturasConfig = useLiveQuery(() => db.asignaturas?.toArray() ?? [], []) ?? [];

  const asignaturas = useMemo(() => {
    if (!group) return [];
    if (asignaturasConfig && asignaturasConfig.length > 0) {
      return asignaturasConfig.map(a => a.nombre).sort();
    }
    return [];
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [group, asignaturasConfig?.length]);

  // Mapa nombre → id de asignatura para pasar prefilledAsignaturaId al formulario
  const asignaturaIdMap = useMemo(() => {
    const map = {};
    (asignaturasConfig || []).forEach(a => { map[a.nombre] = a.id; });
    return map;
  }, [asignaturasConfig]);

  const fechasSemana = useMemo(() => obtenerFechasSemana(fechaSemana), [fechaSemana]);
  const viernesISO = useMemo(() => obtenerViernes(fechaSemana), [fechaSemana]);

  // Query optimizada: un solo between para toda la semana
  const eventosSemana = useLiveQuery(
    async () => {
      if (!activeGroupId || fechasSemana.length === 0) return [];
      return await db.eventosCalendario
        .where('[grupoId+fecha]')
        .between(
          [activeGroupId, fechasSemana[0]],
          [activeGroupId, fechasSemana[4]],
          true,
          true
        )
        .toArray();
    },
    [activeGroupId, fechasSemana[0], fechasSemana[4]],
    []
  );

  // Indexar por fecha-asignatura
  const eventosPorCelda = useMemo(() => {
    const map = {};
    (eventosSemana || []).forEach((evento) => {
      const asignatura = evento.asignatura || null;
      if (asignatura && fechasSemana.includes(evento.fecha)) {
        const key = `${evento.fecha}-${asignatura}`;
        if (!map[key]) map[key] = [];
        map[key].push(evento);
      }
    });
    return map;
  }, [eventosSemana, fechasSemana]);

  // Conteo de eventos por día
  const contadorPorDia = useMemo(() => {
    const counts = [0, 0, 0, 0, 0];
    (eventosSemana || []).forEach((evento) => {
      if (evento.asignatura) {
        const idx = fechasSemana.indexOf(evento.fecha);
        if (idx >= 0) counts[idx]++;
      }
    });
    return counts;
  }, [eventosSemana, fechasSemana]);

  // Navegación
  const irSemanaAnterior = () => {
    const d = new Date(fechaSemana + 'T12:00:00');
    d.setDate(d.getDate() - 7);
    setFechaSemana(d.toISOString().split('T')[0]);
  };

  const irSemanaSiguiente = () => {
    const d = new Date(fechaSemana + 'T12:00:00');
    d.setDate(d.getDate() + 7);
    setFechaSemana(d.toISOString().split('T')[0]);
  };

  const irHoy = () => {
    setFechaSemana(obtenerLunesDeSemana(new Date()));
  };

  // CRUD
  const handleAddInCell = (diaIndex, asignatura) => {
    setPrefilledData({ fecha: fechasSemana[diaIndex], asignatura });
    setEditingEvent(null);
    setShowEventModal(true);
  };

  const handleEditEvent = (event) => {
    setEditingEvent(event);
    setPrefilledData(null);
    setShowEventModal(true);
  };

  const handleDeleteRequest = (event) => {
    setDeleteTarget(event);
  };

  const handleEventSubmit = async (data) => {
    try {
      setFormLoading(true);
      if (editingEvent) {
        await db.eventosCalendario.update(editingEvent.id, {
          nombre: data.nombre.trim(),
          tipo: data.tipo || 'evaluacion',
          fecha: data.fecha,
          descripcion: data.descripcion || null,
          concepto: data.concepto || null,
          areaEvaluacion: data.areaEvaluacion || null,
          asignatura: data.asignatura,
          updatedAt: new Date().toISOString(),
        });

        // Sync to linked evaluación if this event was bridged
        if (editingEvent.evaluacionId) {
          try {
            const evalUpdates = { updatedAt: new Date().toISOString() };
            if (data.nombre) evalUpdates.nombre = data.nombre.trim();
            if (data.fecha) evalUpdates.fecha = data.fecha;
            if (data.concepto !== undefined) evalUpdates.concepto = data.concepto || null;
            await db.evaluaciones.update(editingEvent.evaluacionId, evalUpdates);
          } catch { /* non-blocking */ }
        }

        setToast({ message: 'Evento actualizado', variant: 'success' });
      } else {
        const calEventId = crypto.randomUUID();
        await db.eventosCalendario.add({
          id: calEventId,
          grupoId: activeGroupId,
          temaId: null,
          evaluacionId: null,
          nombre: data.nombre.trim(),
          tipo: data.tipo || 'evaluacion',
          fecha: data.fecha,
          fechaFin: null,
          hora: null,
          descripcion: data.descripcion || null,
          concepto: data.concepto || null,
          areaEvaluacion: data.areaEvaluacion || null,
          asignatura: data.asignatura,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
          syncStatus: 'pending',
        });

        // ── Bridge: crear también como evaluación en Mis Actividades ──────────
        if (data.crearActividad) {
          try {
            const result = await submitEvaluation({
              nombre: data.nombre.trim(),
              fecha: data.fecha,
              asignaturaId: data.asignaturaId || null,
              concepto: data.concepto || null,
              areaEvaluacionId: data.areaEvaluacionId || null,
              ponderacion: null,
              periodoId: null,
              tipoEvaluacion: 'numerica',
              rubricaId: null,
              _skipCalendarEvent: true, // Planeación already manages the calendar event
            }, null);
            // Link the calendar event to the evaluación for bidirectional sync
            if (result.ok && result.evalId) {
              await db.eventosCalendario.update(calEventId, { evaluacionId: result.evalId, temaId: result.temaId });
            }
            setToast({ message: 'Evento y actividad creados', variant: 'success' });
          } catch {
            setToast({ message: 'Evento creado. No se pudo crear la actividad.', variant: 'warning' });
          }
        } else {
          setToast({ message: 'Evento creado', variant: 'success' });
        }
      }
      setShowEventModal(false);
      setEditingEvent(null);
      setPrefilledData(null);
    } catch (error) {
      setToast({ message: error.message || 'Error al guardar', variant: 'error' });
    } finally {
      setFormLoading(false);
    }
  };

  const handleDeleteConfirm = async () => {
    if (!deleteTarget) return;
    try {
      setFormLoading(true);

      // If the event is linked to an evaluación, also delete it and its calendar event
      if (deleteTarget.evaluacionId) {
        try {
          // Delete the linked evaluación (cascades to calificaciones via service)
          const { deleteEvaluation } = await import('../services/evaluationService.js');
          await deleteEvaluation(deleteTarget.evaluacionId);
        } catch { /* non-blocking: eval might already be gone */ }
      }

      // Delete the calendar event itself
      await deleteEvent(deleteTarget.id);

      setToast({ message: 'Evento eliminado', variant: 'success' });
      setDeleteTarget(null);
    } catch (error) {
      setToast({ message: error.message || 'Error al eliminar', variant: 'error' });
    } finally {
      setFormLoading(false);
    }
  };

  // No group
  if (!group) {
    return (
      <div className={styles.screen}>
        <div className={styles.noGroupContainer}>
          <WarningCircle size={48} weight="regular" className={styles.noGroupIcon} />
          <h2 className={styles.noGroupTitle}>No hay grupo seleccionado</h2>
          <p className={styles.noGroupText}>
            Selecciona un grupo para acceder a la planeación semanal.
          </p>
          <Link to="/grupos" className={styles.noGroupLink}>
            <UsersThree size={20} weight="regular" />
            Ir a selección de grupo
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className={styles.screen}>
      {/* Header */}
      <header className={styles.header}>
        <h1 className={styles.title}>Planeación Semanal</h1>
        <p className={styles.subtitle}>{group.nombre} — {group.grado}</p>
      </header>

      {/* Navegación de semanas con botón Hoy */}
      <nav className={styles.weekNav} aria-label="Navegación de semanas">
        <button className={styles.navButton} onClick={irSemanaAnterior} type="button" aria-label="Semana anterior">
          <CaretLeft size={22} weight="bold" />
        </button>
        <div className={styles.weekLabel}>
          <CalendarBlank size={18} weight="regular" aria-hidden="true" />
          <span>{formatearFechaCorta(fechaSemana)} — {formatearFechaCorta(viernesISO)}</span>
        </div>
        <button className={styles.navButton} onClick={irSemanaSiguiente} type="button" aria-label="Semana siguiente">
          <CaretRight size={22} weight="bold" />
        </button>
        <button className={styles.todayButton} onClick={irHoy} type="button">
          Hoy
        </button>
      </nav>

      {/* === MOBILE: Day tabs + list === */}
      <div className={styles.mobileView}>
        <div className={styles.dayTabs} role="tablist">
          {DIAS_SEMANA.map((dia, idx) => {
            const isToday = fechasSemana[idx] === todayKey;
            return (
              <button
                key={dia}
                className={`${styles.dayTab} ${mobileDay === idx ? styles.dayTabActive : ''} ${isToday ? styles.dayTabToday : ''}`}
                onClick={() => setMobileDay(idx)}
                type="button"
                role="tab"
                aria-selected={mobileDay === idx}
              >
                <span className={styles.dayTabLabel}>{DIAS_LABELS_CORTO[dia]}</span>
                {contadorPorDia[idx] > 0 && (
                  <span className={styles.dayTabBadge}>{contadorPorDia[idx]}</span>
                )}
              </button>
            );
          })}
        </div>

        <div className={styles.mobileList}>
          {asignaturas.map((asignatura) => {
            const key = `${fechasSemana[mobileDay]}-${asignatura}`;
            const cellEvents = eventosPorCelda[key] || [];
            return (
              <div key={asignatura} className={styles.mobileCard}>
                <div className={styles.mobileCardHeader}>
                  <span className={styles.mobileSubject}>{asignatura}</span>
                  <button
                    className={styles.mobileAddBtn}
                    onClick={() => handleAddInCell(mobileDay, asignatura)}
                    type="button"
                    aria-label={`Agregar en ${asignatura}`}
                  >
                    <Plus size={16} weight="bold" />
                  </button>
                </div>
                {cellEvents.length === 0 ? (
                  <p className={styles.mobileEmpty}>Sin actividades</p>
                ) : (
                  cellEvents.map(evt => (
                    <div key={evt.id} className={styles.mobileEvent}>
                      <span className={styles.mobileEventName}>{evt.nombre}</span>
                      {evt.areaEvaluacion && <span className={styles.mobileEventArea}>{evt.areaEvaluacion}</span>}
                      <div className={styles.mobileEventActions}>
                        <button onClick={() => handleEditEvent(evt)} type="button" aria-label="Editar" className={styles.mobileActionBtn}>
                          <PencilSimple size={16} weight="regular" />
                        </button>
                        <button onClick={() => handleDeleteRequest(evt)} type="button" aria-label="Eliminar" className={styles.mobileActionBtnDanger}>
                          <Trash size={16} weight="regular" />
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* === DESKTOP: Grid === */}
      <section className={styles.gridSection}>
        <div className={styles.gridContainer} role="grid" aria-label="Cuadrícula de planeación semanal">
          <div className={styles.gridHeaderRow} role="row">
            <div className={styles.cornerCell} role="columnheader">Asignatura</div>
            {DIAS_SEMANA.map((dia, idx) => {
              const isToday = fechasSemana[idx] === todayKey;
              return (
                <div key={dia} className={`${styles.dayHeaderCell} ${isToday ? styles.dayHeaderToday : ''}`} role="columnheader">
                  <span className={styles.dayName}>{DIAS_LABELS[dia]}</span>
                  <span className={styles.dayDate}>
                    {formatearFechaCorta(fechasSemana[idx])}
                    {contadorPorDia[idx] > 0 && <span className={styles.dayBadge}>{contadorPorDia[idx]}</span>}
                  </span>
                </div>
              );
            })}
          </div>

          {asignaturas.map((asignatura) => (
            <div key={asignatura} className={styles.gridRow} role="row">
              <div className={styles.subjectCell} role="rowheader">
                <span className={styles.subjectName}>{asignatura}</span>
              </div>
              {DIAS_SEMANA.map((dia, diaIndex) => {
                const fecha = fechasSemana[diaIndex];
                const key = `${fecha}-${asignatura}`;
                const cellEvents = eventosPorCelda[key] || [];
                const isToday = fecha === todayKey;

                return (
                  <div key={dia} className={`${styles.gridCell} ${isToday ? styles.gridCellToday : ''}`} role="gridcell">
                    {cellEvents.map((evento) => (
                      <div key={evento.id} className={styles.cellEvent}>
                        <span className={styles.cellEventName}>{evento.nombre}</span>
                        {evento.areaEvaluacion && (
                          <span className={styles.cellEventArea}>{evento.areaEvaluacion}</span>
                        )}
                        <div className={styles.cellEventActions}>
                          <button
                            className={styles.cellActionBtn}
                            onClick={() => handleEditEvent(evento)}
                            type="button"
                            aria-label={`Editar ${evento.nombre}`}
                          >
                            <PencilSimple size={14} weight="regular" />
                          </button>
                          <button
                            className={`${styles.cellActionBtn} ${styles.cellActionDelete}`}
                            onClick={() => handleDeleteRequest(evento)}
                            type="button"
                            aria-label={`Eliminar ${evento.nombre}`}
                          >
                            <Trash size={14} weight="regular" />
                          </button>
                        </div>
                      </div>
                    ))}
                    <button
                      className={styles.addCellButton}
                      onClick={() => handleAddInCell(diaIndex, asignatura)}
                      type="button"
                      aria-label={`Agregar en ${asignatura} - ${DIAS_LABELS[dia]}`}
                    >
                      <Plus size={14} weight="bold" />
                    </button>
                  </div>
                );
              })}
            </div>
          ))}
        </div>
      </section>

      {/* Modal */}
      <Modal
        isOpen={showEventModal}
        onClose={() => { setShowEventModal(false); setEditingEvent(null); setPrefilledData(null); }}
        title={editingEvent ? 'Editar evento' : 'Nuevo evento'}
      >
        <PlaneacionEventForm
          initialData={editingEvent}
          prefilledAsignatura={prefilledData?.asignatura || editingEvent?.asignatura || ''}
          prefilledFecha={prefilledData?.fecha || editingEvent?.fecha || ''}
          prefilledAsignaturaId={
            prefilledData?.asignatura
              ? asignaturaIdMap[prefilledData.asignatura]
              : editingEvent?.asignatura
                ? asignaturaIdMap[editingEvent.asignatura]
                : null
          }
          onSubmit={handleEventSubmit}
          onCancel={() => { setShowEventModal(false); setEditingEvent(null); setPrefilledData(null); }}
          loading={formLoading}
        />
      </Modal>

      <ConfirmDialog
        isOpen={!!deleteTarget}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDeleteConfirm}
        title="Eliminar evento"
        message={<span>¿Eliminar <strong>{deleteTarget?.nombre}</strong>?</span>}
        confirmText="Eliminar"
        cancelText="Cancelar"
        variant="danger"
        loading={formLoading}
      />

      {toast && <Toast message={toast.message} variant={toast.variant} onDismiss={() => setToast(null)} />}
    </div>
  );
}
