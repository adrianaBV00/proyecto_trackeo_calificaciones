import { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import {
  CaretLeft,
  CaretRight,
  Microphone,
  Check,
  X,
  Lightning,
  ListBullets,
  ClockCounterClockwise,
  FloppyDisk,
  ArrowCounterClockwise,
  NoteBlank,
} from '@phosphor-icons/react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useAppContext } from '../context/AppContext.jsx';
import { useGroupContext } from '../context/GroupContext.jsx';
import { EmptyState, LoadingSpinner, Toast, ConfirmDialog } from '../components/common';
import { AttendanceVoice, AttendanceHistory, AttendanceSwipeCard } from '../components/attendance';
import { NotaRapida } from '../components/students';
import { AttendanceGrid } from '../components/pase-lista-express';
import {
  getGroups,
  recordAttendance,
  updateAttendance,
  getAttendanceByDate,
  checkExistingAttendance,
  bulkUpdateAttendance,
  calculateBulkAttendancePercentages,
} from '../services';
import { ATTENDANCE_STATUS, EVENT_TYPES, LIMITS } from '../data/constants.js';
import { db } from '../data/db.js';
import { getSchoolPeriod } from '../services/calendarService.js';
import { useBAPStatus } from '../hooks/useBAPStatus.js';
import styles from './AttendanceScreen.module.css';

const TABS = [
  { id: 'normal', label: 'Normal', icon: ListBullets },
  { id: 'express', label: 'Express', icon: Lightning },
  { id: 'voice', label: 'Voz', icon: Microphone },
  { id: 'history', label: 'Historial', icon: ClockCounterClockwise },
];

/**
 * Genera iniciales de un nombre completo.
 */
function getInitials(name) {
  if (!name) return '??';
  const parts = name.trim().split(/\s+/);
  if (parts.length === 1) return parts[0].substring(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

/**
 * Formatea fecha para mostrar en el banner.
 */
function formatDisplayDate(dateStr) {
  const d = new Date(dateStr + 'T12:00:00');
  return d.toLocaleDateString('es-MX', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  }).replace(/^\w/, c => c.toUpperCase());
}

/**
 * Determina si una fecha es fin de semana.
 */
function isWeekend(dateStr) {
  const d = new Date(dateStr + 'T12:00:00');
  const day = d.getDay();
  return day === 0 || day === 6;
}

/**
 * Pantalla unificada de Asistencia.
 * Tabs: Normal (tabla detallada), Express (cuadrícula rápida), Voz, Historial.
 */
export default function AttendanceScreen() {
  const { activeGroupId } = useAppContext();
  const { group, students } = useGroupContext();
  const navigate = useNavigate();

  // Estado general
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState(null);

  // Active tab (read from URL search params)
  const [searchParams] = useSearchParams();
  const initialTab = TABS.some(t => t.id === searchParams.get('tab')) ? searchParams.get('tab') : 'normal';
  const [activeTab, setActiveTab] = useState(initialTab);

  // Fecha
  const [selectedDate, setSelectedDate] = useState(() => new Date().toISOString().split('T')[0]);

  // Asistencia
  const [attendanceMap, setAttendanceMap] = useState({});
  const [attendanceRecordsMap, setAttendanceRecordsMap] = useState({});
  const [attendancePercentages, setAttendancePercentages] = useState({});
  const [isModifying, setIsModifying] = useState(false);
  const [loadingAttendance, setLoadingAttendance] = useState(false);

  // Express save state
  const [saving, setSaving] = useState(false);
  const [expressError, setExpressError] = useState(null);
  const [expressSuccess, setExpressSuccess] = useState(null);

  // Mobile card index (normal mode)
  const [currentStudentIndex, setCurrentStudentIndex] = useState(0);

  // Confirm dialog
  const [confirmDialog, setConfirmDialog] = useState(null);

  // Blocked day
  const [blockedReason, setBlockedReason] = useState(null);

  // BAP
  const estudianteIds = students.map(s => s.id);
  const bapMap = useBAPStatus(estudianteIds);

  // Nota rápida popover state
  const [notaOpenFor, setNotaOpenFor] = useState(null);
  const notaRef = useRef(null);

  // Close nota popover on click outside
  useEffect(() => {
    function handleClickOutside(e) {
      if (notaRef.current && !notaRef.current.contains(e.target)) {
        setNotaOpenFor(null);
      }
    }
    if (notaOpenFor) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [notaOpenFor]);

  // Cargar datos iniciales
  useEffect(() => {
    async function loadInitial() {
      try {
        await getGroups();
      } catch {
        setToast({ message: 'Error al cargar los grupos', variant: 'error' });
      } finally {
        setLoading(false);
      }
    }
    loadInitial();
  }, []);

  // Verificar si el día está bloqueado
  useEffect(() => {
    let cancelled = false;
    async function checkBlocked() {
      if (isWeekend(selectedDate)) {
        if (!cancelled) setBlockedReason('Es fin de semana. No se toma asistencia.');
        return;
      }
      if (activeGroupId) {
        try {
          const period = await getSchoolPeriod(activeGroupId);
          if (period) {
            if (selectedDate < period.fechaInicio) {
              if (!cancelled) setBlockedReason(`Fuera del periodo escolar (inicia ${period.fechaInicio})`);
              return;
            }
            if (selectedDate > period.fechaFin) {
              if (!cancelled) setBlockedReason(`Fuera del periodo escolar (terminó ${period.fechaFin})`);
              return;
            }
          }
          const events = await db.eventosCalendario
            .where('[grupoId+fecha]')
            .equals([activeGroupId, selectedDate])
            .toArray();
          const noClassEvent = events.find(e => e.tipo === EVENT_TYPES.NO_CLASES);
          if (!cancelled) {
            setBlockedReason(noClassEvent ? `No hay clases: ${noClassEvent.nombre}` : null);
          }
        } catch {
          if (!cancelled) setBlockedReason(null);
        }
      } else {
        if (!cancelled) setBlockedReason(null);
      }
    }
    checkBlocked();
    return () => { cancelled = true; };
  }, [selectedDate, activeGroupId]);

  // Cargar asistencia existente
  useEffect(() => {
    let cancelled = false;
    async function loadExisting() {
      if (!activeGroupId || !selectedDate) {
        if (!cancelled) {
          setAttendanceMap({});
          setAttendanceRecordsMap({});
          setIsModifying(false);
          setLoadingAttendance(false);
        }
        return;
      }
      if (!cancelled) setLoadingAttendance(true);
      try {
        const data = await checkExistingAttendance(activeGroupId, selectedDate);
        if (cancelled) return;
        if (data.hasRecords) {
          const map = {};
          const recordsMap = {};
          for (const record of data.records) {
            map[record.estudianteId] = record.estado;
            recordsMap[record.estudianteId] = record;
          }
          setAttendanceMap(map);
          setAttendanceRecordsMap(recordsMap);
          setIsModifying(true);
        } else {
          // For express mode, default all to Presente
          const defaultMap = {};
          students.forEach(s => { defaultMap[s.id] = ATTENDANCE_STATUS.PRESENTE; });
          setAttendanceMap(defaultMap);
          setAttendanceRecordsMap({});
          setIsModifying(false);
        }
      } catch {
        if (!cancelled) setToast({ message: 'Error al verificar asistencia existente', variant: 'error' });
      } finally {
        if (!cancelled) setLoadingAttendance(false);
      }
    }
    loadExisting();
    return () => { cancelled = true; };
  }, [activeGroupId, selectedDate, students]);

  // Calcular porcentajes (bulk query — una sola consulta para todos los estudiantes)
  useEffect(() => {
    let cancelled = false;
    async function loadPercentages() {
      if (!students || students.length === 0) return;
      try {
        const studentIds = students.map(s => s.id);
        const percentages = await calculateBulkAttendancePercentages(studentIds);
        if (!cancelled) setAttendancePercentages(percentages);
      } catch {
        if (!cancelled) setAttendancePercentages({});
      }
    }
    loadPercentages();
    return () => { cancelled = true; };
  }, [students, attendanceMap]);

  // Stats del día
  const stats = useMemo(() => {
    const p = Object.values(attendanceMap).filter(s => s === ATTENDANCE_STATUS.PRESENTE).length;
    const f = Object.values(attendanceMap).filter(s => s === ATTENDANCE_STATUS.AUSENTE).length;
    const r = Object.values(attendanceMap).filter(s => s === ATTENDANCE_STATUS.RETARDO).length;
    return { p, f, r };
  }, [attendanceMap]);

  const totalStudents = students ? students.length : 0;

  // Date navigation
  function handlePrevDay() {
    const d = new Date(selectedDate + 'T12:00:00');
    d.setDate(d.getDate() - 1);
    setSelectedDate(d.toISOString().split('T')[0]);
  }
  function handleNextDay() {
    const d = new Date(selectedDate + 'T12:00:00');
    d.setDate(d.getDate() + 1);
    setSelectedDate(d.toISOString().split('T')[0]);
  }

  // Status change (individual, immediate save for normal mode)
  const handleStatusChange = useCallback(async (studentId, status) => {
    if (!activeGroupId || !selectedDate) return;
    const existingRecord = attendanceRecordsMap[studentId];
    try {
      if (existingRecord && existingRecord.estado !== status) {
        await updateAttendance(existingRecord.id, { estado: status });
        setAttendanceMap(prev => ({ ...prev, [studentId]: status }));
        setAttendanceRecordsMap(prev => ({
          ...prev, [studentId]: { ...prev[studentId], estado: status },
        }));
      } else if (!existingRecord) {
        const result = await recordAttendance({
          estudianteId: studentId,
          grupoId: activeGroupId,
          fecha: selectedDate,
          estado: status,
        });
        if (result.exists) {
          await updateAttendance(result.existingRecord.id, { estado: status });
          setAttendanceRecordsMap(prev => ({
            ...prev, [studentId]: { ...result.existingRecord, estado: status },
          }));
        }
        setAttendanceMap(prev => ({ ...prev, [studentId]: status }));
      }
    } catch {
      setToast({ message: 'Error al registrar asistencia', variant: 'error' });
    }
  }, [activeGroupId, selectedDate, attendanceRecordsMap]);

  // Express: local-only change (no immediate save)
  const handleExpressStatusChange = useCallback((studentId, status) => {
    setAttendanceMap(prev => ({ ...prev, [studentId]: status }));
  }, []);

  // Express: save all
  const handleExpressSave = useCallback(async () => {
    if (!group || students.length === 0) return;
    setSaving(true);
    setExpressError(null);
    setExpressSuccess(null);

    try {
      for (const student of students) {
        const estado = attendanceMap[student.id] || ATTENDANCE_STATUS.PRESENTE;
        const existingRecord = attendanceRecordsMap[student.id];

        if (existingRecord) {
          await updateAttendance(existingRecord.id, { estado });
        } else {
          const result = await recordAttendance({
            estudianteId: student.id,
            grupoId: group.id,
            fecha: selectedDate,
            estado,
          });
          if (result.exists && result.existingRecord) {
            await updateAttendance(result.existingRecord.id, { estado });
          }
        }
      }

      setExpressSuccess('Asistencia guardada exitosamente.');
      setTimeout(() => setExpressSuccess(null), LIMITS.TOAST_AUTO_DISMISS_MS);

      // Reload records
      const updatedRecords = await getAttendanceByDate(group.id, selectedDate);
      const newMap = {};
      updatedRecords.forEach(reg => { newMap[reg.estudianteId] = reg; });
      setAttendanceRecordsMap(newMap);
      setIsModifying(true);
    } catch {
      setExpressError('No se pudo guardar la asistencia. Intente nuevamente.');
    } finally {
      setSaving(false);
    }
  }, [group, students, attendanceMap, attendanceRecordsMap, selectedDate]);

  // Mobile navigation (normal mode)
  function handleMobileStatus(status) {
    if (!students || students.length === 0) return;
    const student = students[currentStudentIndex];
    handleStatusChange(student.id, status);
    if (currentStudentIndex < totalStudents - 1) {
      setTimeout(() => setCurrentStudentIndex(i => i + 1), 300);
    }
  }

  // Voice handlers
  const handleVoiceIndividualCommand = useCallback(async (studentId, status) => {
    await handleStatusChange(studentId, status);
  }, [handleStatusChange]);

  const handleVoiceBulkCommand = useCallback(async (status) => {
    if (isModifying) {
      return new Promise((resolve, reject) => {
        setConfirmDialog({ status, resolve, reject });
      });
    }
    await bulkUpdateAttendance(activeGroupId, selectedDate, status);
    const records = await getAttendanceByDate(activeGroupId, selectedDate);
    const map = {};
    const recordsMap = {};
    for (const record of records) {
      map[record.estudianteId] = record.estado;
      recordsMap[record.estudianteId] = record;
    }
    setAttendanceMap(map);
    setAttendanceRecordsMap(recordsMap);
    setIsModifying(true);
  }, [activeGroupId, selectedDate, isModifying]);

  const handleConfirmBulk = useCallback(async () => {
    if (!confirmDialog) return;
    try {
      await bulkUpdateAttendance(activeGroupId, selectedDate, confirmDialog.status);
      const records = await getAttendanceByDate(activeGroupId, selectedDate);
      const map = {};
      const recordsMap = {};
      for (const record of records) {
        map[record.estudianteId] = record.estado;
        recordsMap[record.estudianteId] = record;
      }
      setAttendanceMap(map);
      setAttendanceRecordsMap(recordsMap);
      setIsModifying(true);
      confirmDialog.resolve();
    } catch (err) {
      confirmDialog.reject(err);
    } finally {
      setConfirmDialog(null);
    }
  }, [confirmDialog, activeGroupId, selectedDate]);

  const handleCancelBulk = useCallback(() => {
    if (confirmDialog) {
      confirmDialog.reject(new Error('Operación cancelada'));
      setConfirmDialog(null);
    }
  }, [confirmDialog]);

  // Impact helper
  function getImpact(percentage) {
    if (percentage >= 90) return { label: 'OK', className: styles.impactOk };
    if (percentage >= 80) return { label: '⚠ Riesgo', className: styles.impactRiesgo };
    return { label: '● Crítico', className: styles.impactCritico };
  }

  if (loading) {
    return (
      <div className={styles.screen}>
        <LoadingSpinner label="Cargando..." />
      </div>
    );
  }

  const hasGroup = !!activeGroupId;
  const hasStudents = students && students.length > 0;
  const currentStudent = hasStudents ? students[currentStudentIndex] : null;

  return (
    <div className={styles.screen}>
      {/* Tab bar */}
      <div className={styles.tabBar} role="tablist" aria-label="Modo de asistencia">
        {TABS.map(tab => {
          const Icon = tab.icon;
          return (
            <button
              key={tab.id}
              role="tab"
              aria-selected={activeTab === tab.id}
              className={`${styles.tabButton} ${activeTab === tab.id ? styles.tabActive : ''}`}
              onClick={() => setActiveTab(tab.id)}
            >
              <Icon size={20} weight={activeTab === tab.id ? 'bold' : 'regular'} />
              <span className={styles.tabLabel}>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* Date navigator (not shown for history) */}
      {hasGroup && activeTab !== 'history' && (
        <div className={styles.dateBar}>
          <button className={styles.dateArrow} onClick={handlePrevDay} aria-label="Día anterior" type="button">
            <CaretLeft size={18} weight="bold" />
          </button>
          <div className={styles.dateInfo}>
            <span className={styles.dateText}>{formatDisplayDate(selectedDate)}</span>
            <span className={styles.dateCount}>{stats.p} / {totalStudents} presentes</span>
          </div>
          <button className={styles.dateArrow} onClick={handleNextDay} aria-label="Día siguiente" type="button">
            <CaretRight size={18} weight="bold" />
          </button>
        </div>
      )}

      {/* Stats counters (not shown for history) */}
      {hasGroup && hasStudents && activeTab !== 'history' && (
        <div className={styles.statsRow}>
          <div className={styles.statsCounters}>
            <span className={styles.statItem}>
              <span className={`${styles.statDot} ${styles.dotPresente}`}>P</span>
              <span className={styles.statValue}>{stats.p}</span>
            </span>
            <span className={styles.statItem}>
              <span className={`${styles.statDot} ${styles.dotFalta}`}>F</span>
              <span className={styles.statValue}>{stats.f}</span>
            </span>
            <span className={styles.statItem}>
              <span className={`${styles.statDot} ${styles.dotRetardo}`}>R</span>
              <span className={styles.statValue}>{stats.r}</span>
            </span>
            <div className={styles.progressBar}>
              <div
                className={styles.progressFill}
                style={{ width: totalStudents > 0 ? `${(Object.keys(attendanceMap).length / totalStudents) * 100}%` : '0%' }}
              />
            </div>
          </div>
        </div>
      )}

      {/* Empty / Blocked states */}
      {!hasGroup && (
        <EmptyState icon={Check} title="Selecciona un grupo" message="Elige un grupo para tomar asistencia." />
      )}

      {hasGroup && blockedReason && activeTab !== 'history' && (
        <div className={styles.blockedBanner}>
          <X size={24} weight="bold" color="var(--color-peligro)" />
          <div className={styles.blockedText}>
            <strong>Asistencia no disponible</strong>
            <span>{blockedReason}</span>
          </div>
        </div>
      )}

      {hasGroup && !blockedReason && !hasStudents && activeTab !== 'history' && (
        <EmptyState icon={Check} title="Sin estudiantes" message="Este grupo no tiene estudiantes registrados." />
      )}

      {hasGroup && !blockedReason && hasStudents && loadingAttendance && activeTab !== 'history' && (
        <LoadingSpinner label="Cargando asistencia..." />
      )}

      {/* === TAB: Normal (table view) === */}
      {hasGroup && !blockedReason && hasStudents && !loadingAttendance && activeTab === 'normal' && (
        <>
          {/* Mobile swipe card view */}
          <div className={styles.mobileCardView}>
            <AttendanceSwipeCard
              student={currentStudent}
              currentIndex={currentStudentIndex}
              totalStudents={totalStudents}
              currentStatus={attendanceMap[currentStudent?.id] || null}
              onStatusChange={(studentId, status) => {
                handleStatusChange(studentId, status);
                if (currentStudentIndex < totalStudents - 1) {
                  setTimeout(() => setCurrentStudentIndex(i => i + 1), 350);
                }
              }}
              onSkip={() => {
                if (currentStudentIndex < totalStudents - 1) {
                  setCurrentStudentIndex(i => i + 1);
                }
              }}
            />
          </div>

          {/* Desktop table */}
          <div className={styles.desktopTable}>
            <div className={styles.tableHeader}>
              <span className={styles.colAlumno}>ALUMNO</span>
              <span className={styles.colStatus}>P</span>
              <span className={styles.colStatus}>F</span>
              <span className={styles.colStatus}>R</span>
              <span className={styles.colPercent}>% ASIST.</span>
              <span className={styles.colImpact}>IMPACTO</span>
            </div>
            <div className={styles.tableBody}>
              {students.map((student) => {
                const currentStatus = attendanceMap[student.id] || null;
                const percentage = attendancePercentages[student.id] || 0;
                const impact = getImpact(percentage);
                return (
                  <div key={student.id} className={styles.tableRow}>
                    <div className={styles.colAlumno}>
                      <div className={styles.rowAvatar}>{getInitials(student.nombreCompleto)}</div>
                      <span className={styles.rowName}>{student.nombreCompleto}</span>
                      <div className={styles.notaWrapper} ref={notaOpenFor === student.id ? notaRef : undefined}>
                        <button
                          type="button"
                          className={styles.notaBtn}
                          onClick={() => setNotaOpenFor(notaOpenFor === student.id ? null : student.id)}
                          aria-label={`Nota rápida para ${student.nombreCompleto}`}
                          title="Nota rápida"
                        >
                          <NoteBlank size={14} weight="regular" />
                        </button>
                        {notaOpenFor === student.id && (
                          <NotaRapida
                            estudianteId={student.id}
                            grupoId={activeGroupId}
                            nombreEstudiante={student.nombreCompleto}
                            temas={[]}
                            visible={true}
                            onClose={() => setNotaOpenFor(null)}
                            mode="popover"
                          />
                        )}
                      </div>
                    </div>
                    <span className={styles.colStatus}>
                      <button type="button" className={`${styles.statusBtn} ${currentStatus === ATTENDANCE_STATUS.PRESENTE ? styles.statusActive : ''}`} onClick={() => handleStatusChange(student.id, ATTENDANCE_STATUS.PRESENTE)} aria-label="Presente" aria-pressed={currentStatus === ATTENDANCE_STATUS.PRESENTE}>P</button>
                    </span>
                    <span className={styles.colStatus}>
                      <button type="button" className={`${styles.statusBtn} ${styles.statusBtnFalta} ${currentStatus === ATTENDANCE_STATUS.AUSENTE ? styles.statusActiveFalta : ''}`} onClick={() => handleStatusChange(student.id, ATTENDANCE_STATUS.AUSENTE)} aria-label="Falta" aria-pressed={currentStatus === ATTENDANCE_STATUS.AUSENTE}>F</button>
                    </span>
                    <span className={styles.colStatus}>
                      <button type="button" className={`${styles.statusBtn} ${styles.statusBtnRetardo} ${currentStatus === ATTENDANCE_STATUS.RETARDO ? styles.statusActiveRetardo : ''}`} onClick={() => handleStatusChange(student.id, ATTENDANCE_STATUS.RETARDO)} aria-label="Retardo" aria-pressed={currentStatus === ATTENDANCE_STATUS.RETARDO}>R</button>
                    </span>
                    <span className={styles.colPercent}>
                      <span className={`${styles.percentBadge} ${percentage >= 90 ? styles.percentOk : percentage >= 80 ? styles.percentRiesgo : styles.percentCritico}`}>{percentage}%</span>
                    </span>
                    <span className={`${styles.colImpact} ${impact.className}`}>{impact.label}</span>
                  </div>
                );
              })}
            </div>
          </div>
        </>
      )}

      {/* === TAB: Express (grid view with save button) === */}
      {hasGroup && !blockedReason && hasStudents && !loadingAttendance && activeTab === 'express' && (
        <div className={styles.expressContainer}>
          {expressError && (
            <div className={styles.errorBanner} role="alert">
              <span>{expressError}</span>
              <button type="button" className={styles.retryButton} onClick={() => { setExpressError(null); handleExpressSave(); }}>
                <ArrowCounterClockwise size={16} weight="bold" /> Reintentar
              </button>
            </div>
          )}
          {expressSuccess && (
            <div className={styles.successBanner} role="status">{expressSuccess}</div>
          )}
          {isModifying && !expressSuccess && (
            <div className={styles.infoBanner} role="status">
              Ya existe un registro para este día. Los cambios actualizarán la asistencia.
            </div>
          )}

          <AttendanceGrid
            estudiantes={students}
            estados={attendanceMap}
            onEstadoChange={handleExpressStatusChange}
            bapMap={bapMap}
            onBAPClick={(estudianteId) => navigate(`/bap/${estudianteId}`)}
          />

          <div className={styles.saveBar}>
            <button type="button" className={styles.saveButton} onClick={handleExpressSave} disabled={saving} aria-label="Guardar asistencia">
              <FloppyDisk size={20} weight="bold" />
              {saving ? 'Guardando...' : 'Guardar asistencia'}
            </button>
          </div>
        </div>
      )}

      {/* === TAB: Voice === */}
      {hasGroup && !blockedReason && hasStudents && !loadingAttendance && activeTab === 'voice' && (
        <AttendanceVoice
          students={students}
          onIndividualCommand={handleVoiceIndividualCommand}
          onBulkCommand={handleVoiceBulkCommand}
        />
      )}

      {/* === TAB: History === */}
      {hasGroup && activeTab === 'history' && (
        <AttendanceHistory groupId={activeGroupId} />
      )}

      {/* Confirm dialog */}
      <ConfirmDialog
        isOpen={!!confirmDialog}
        onClose={handleCancelBulk}
        onConfirm={handleConfirmBulk}
        title="Modificar asistencia de todos"
        message={confirmDialog ? (
          <span>¿Deseas cambiar el estado de <strong>todos</strong> a <strong>{confirmDialog.status}</strong>?</span>
        ) : ''}
        confirmText="Confirmar"
        cancelText="Cancelar"
        variant="primary"
      />

      {toast && (
        <Toast message={toast.message} variant={toast.variant} onDismiss={() => setToast(null)} />
      )}
    </div>
  );
}
