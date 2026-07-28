import { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import {
  CaretLeft,
  CaretRight,
  Microphone,
  Check,
  X,
  ListBullets,
  ClockCounterClockwise,
  NoteBlank,
  Users,
} from '@phosphor-icons/react';
import { useSearchParams } from 'react-router-dom';
import { useAppContext } from '../context/AppContext.jsx';
import { useGroupContext } from '../context/GroupContext.jsx';
import { EmptyState, LoadingSpinner, Toast, ConfirmDialog } from '../components/common';
import { AttendanceVoice, AttendanceHistory, AttendanceSwipeCard } from '../components/attendance';
import { NotaRapida } from '../components/students';
import {
  recordAttendance,
  updateAttendance,
  getAttendanceByDate,
  checkExistingAttendance,
  bulkUpdateAttendance,
  calculateBulkAttendancePercentages,
} from '../services';
import { ATTENDANCE_STATUS, EVENT_TYPES } from '../data/constants.js';
import { db } from '../data/db.js';
import styles from './AttendanceScreen.module.css';

const TABS = [
  { id: 'normal', label: 'Pase de lista', icon: ListBullets },
  { id: 'history', label: 'Historial', icon: ClockCounterClockwise },
];

function getInitials(name) {
  if (!name) return '??';
  const parts = name.trim().split(/\s+/);
  if (parts.length === 1) return parts[0].substring(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

function formatDisplayDate(dateStr) {
  const d = new Date(dateStr + 'T12:00:00');
  return d.toLocaleDateString('es-MX', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
  });
}

function isWeekend(dateStr) {
  const d = new Date(dateStr + 'T12:00:00');
  const day = d.getDay();
  return day === 0 || day === 6;
}

/**
 * Pantalla de Asistencia simplificada.
 * 2 tabs: Pase de lista + Historial.
 * Voz accesible como botón flotante.
 * Incluye "Todos presentes" para registro rápido.
 */
export default function AttendanceScreen() {
  const { activeGroupId } = useAppContext();
  const { students } = useGroupContext();

  const [toast, setToast] = useState(null);

  const [searchParams] = useSearchParams();
  const initialTab = TABS.some(t => t.id === searchParams.get('tab')) ? searchParams.get('tab') : 'normal';
  const [activeTab, setActiveTab] = useState(initialTab);

  const [selectedDate, setSelectedDate] = useState(() => new Date().toISOString().split('T')[0]);
  const [attendanceMap, setAttendanceMap] = useState({});
  const [attendanceRecordsMap, setAttendanceRecordsMap] = useState({});
  const [attendancePercentages, setAttendancePercentages] = useState({});
  const [isModifying, setIsModifying] = useState(false);
  const [loadingAttendance, setLoadingAttendance] = useState(false);

  // Mobile card index
  const [currentStudentIndex, setCurrentStudentIndex] = useState(0);

  // Voice modal
  const [showVoice, setShowVoice] = useState(false);

  // Confirm dialog
  const [confirmDialog, setConfirmDialog] = useState(null);

  // Blocked day
  const [blockedReason, setBlockedReason] = useState(null);

  // Nota rápida
  const [notaOpenFor, setNotaOpenFor] = useState(null);
  const notaRef = useRef(null);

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

  // Check blocked day
  useEffect(() => {
    let cancelled = false;
    async function checkBlocked() {
      // Weekend check
      if (isWeekend(selectedDate)) {
        if (!cancelled) setBlockedReason('Fin de semana');
        return;
      }

      // Check if date is within an active ciclo escolar
      try {
        const ciclos = await db.ciclosEscolares.toArray();
        if (ciclos.length > 0) {
          const inCiclo = ciclos.some(c => selectedDate >= c.fechaInicio && selectedDate <= c.fechaFin);
          if (!inCiclo) {
            if (!cancelled) setBlockedReason('Fuera del ciclo escolar');
            return;
          }
        }
      } catch { /* skip check if table doesn't exist */ }

      // Check for no_clases events
      if (activeGroupId) {
        try {
          const events = await db.eventosCalendario
            .where('[grupoId+fecha]')
            .equals([activeGroupId, selectedDate])
            .toArray();
          const globalEvents = await db.eventosCalendario
            .where('fecha')
            .equals(selectedDate)
            .and(e => e.grupoId === null || e.grupoId === undefined)
            .toArray();
          const allEvents = [...events, ...globalEvents];
          const noClassEvent = allEvents.find(e => e.tipo === EVENT_TYPES.NO_CLASES || e.tipo === 'no_clases');
          if (!cancelled) setBlockedReason(noClassEvent ? `No hay clases: ${noClassEvent.nombre}` : null);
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

  // Load existing attendance
  useEffect(() => {
    let cancelled = false;
    async function loadExisting() {
      if (!activeGroupId || !selectedDate) {
        if (!cancelled) { setAttendanceMap({}); setAttendanceRecordsMap({}); setIsModifying(false); setLoadingAttendance(false); }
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
          setAttendanceMap({});
          setAttendanceRecordsMap({});
          setIsModifying(false);
        }
      } catch {
        if (!cancelled) setToast({ message: 'Error al cargar asistencia', variant: 'error' });
      } finally {
        if (!cancelled) setLoadingAttendance(false);
      }
    }
    loadExisting();
    return () => { cancelled = true; };
  }, [activeGroupId, selectedDate, students]);

  // Bulk percentages
  useEffect(() => {
    let cancelled = false;
    async function loadPercentages() {
      if (!students || students.length === 0) return;
      try {
        const ids = students.map(s => s.id);
        const pcts = await calculateBulkAttendancePercentages(ids);
        if (!cancelled) setAttendancePercentages(pcts);
      } catch {
        if (!cancelled) setAttendancePercentages({});
      }
    }
    loadPercentages();
    return () => { cancelled = true; };
  }, [students, attendanceMap]);

  // Stats
  const stats = useMemo(() => {
    const p = Object.values(attendanceMap).filter(s => s === ATTENDANCE_STATUS.PRESENTE).length;
    const f = Object.values(attendanceMap).filter(s => s === ATTENDANCE_STATUS.AUSENTE).length;
    const r = Object.values(attendanceMap).filter(s => s === ATTENDANCE_STATUS.RETARDO).length;
    return { p, f, r };
  }, [attendanceMap]);

  const totalStudents = students ? students.length : 0;
  const progressPercent = totalStudents > 0 ? Math.round((Object.keys(attendanceMap).length / totalStudents) * 100) : 0;

  // Date navigation
  function handlePrevDay() {
    const d = new Date(selectedDate + 'T12:00:00');
    d.setDate(d.getDate() - 1);
    setSelectedDate(d.toISOString().split('T')[0]);
    setCurrentStudentIndex(0);
  }
  function handleNextDay() {
    const d = new Date(selectedDate + 'T12:00:00');
    d.setDate(d.getDate() + 1);
    setSelectedDate(d.toISOString().split('T')[0]);
    setCurrentStudentIndex(0);
  }

  // Status change (individual, immediate)
  const handleStatusChange = useCallback(async (studentId, status) => {
    if (!activeGroupId || !selectedDate) return;
    const existingRecord = attendanceRecordsMap[studentId];
    try {
      if (existingRecord && existingRecord.estado !== status) {
        await updateAttendance(existingRecord.id, { estado: status });
        setAttendanceMap(prev => ({ ...prev, [studentId]: status }));
        setAttendanceRecordsMap(prev => ({ ...prev, [studentId]: { ...prev[studentId], estado: status } }));
      } else if (!existingRecord) {
        const result = await recordAttendance({ estudianteId: studentId, grupoId: activeGroupId, fecha: selectedDate, estado: status });
        if (result.exists) {
          await updateAttendance(result.existingRecord.id, { estado: status });
          setAttendanceRecordsMap(prev => ({ ...prev, [studentId]: { ...result.existingRecord, estado: status } }));
        }
        setAttendanceMap(prev => ({ ...prev, [studentId]: status }));
      }
    } catch {
      setToast({ message: 'Error al registrar asistencia', variant: 'error' });
    }
  }, [activeGroupId, selectedDate, attendanceRecordsMap]);

  // "Todos presentes" — bulk action
  const handleAllPresent = useCallback(async () => {
    if (!activeGroupId || !selectedDate) return;
    try {
      setLoadingAttendance(true);
      await bulkUpdateAttendance(activeGroupId, selectedDate, ATTENDANCE_STATUS.PRESENTE);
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
      setToast({ message: '✓ Todos marcados como presentes', variant: 'success' });
    } catch {
      setToast({ message: 'Error al marcar todos presentes', variant: 'error' });
    } finally {
      setLoadingAttendance(false);
    }
  }, [activeGroupId, selectedDate]);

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
      confirmDialog.reject(new Error('Cancelado'));
      setConfirmDialog(null);
    }
  }, [confirmDialog]);

  function getImpact(percentage) {
    if (percentage >= 90) return { label: 'OK', className: styles.impactOk };
    if (percentage >= 80) return { label: '⚠', className: styles.impactRiesgo };
    return { label: '●', className: styles.impactCritico };
  }

  const hasGroup = !!activeGroupId;
  const hasStudents = students && students.length > 0;
  const currentStudent = hasStudents ? students[currentStudentIndex] : null;

  return (
    <div className={styles.screen}>
      {/* Tab bar (solo 2 tabs) */}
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

      {/* Date + Stats consolidados en una línea */}
      {hasGroup && activeTab !== 'history' && (
        <div className={styles.dateStatsBar}>
          <button className={styles.dateArrow} onClick={handlePrevDay} aria-label="Día anterior" type="button">
            <CaretLeft size={18} weight="bold" />
          </button>
          <div className={styles.dateInfo}>
            <span className={styles.dateText}>{formatDisplayDate(selectedDate)}</span>
            <span className={styles.statsInline}>
              <span className={styles.statP}>P{stats.p}</span>
              <span className={styles.statF}>F{stats.f}</span>
              <span className={styles.statR}>R{stats.r}</span>
            </span>
          </div>
          <button className={styles.dateArrow} onClick={handleNextDay} aria-label="Día siguiente" type="button">
            <CaretRight size={18} weight="bold" />
          </button>
        </div>
      )}

      {/* Progress bar */}
      {hasGroup && hasStudents && activeTab !== 'history' && !blockedReason && (
        <div className={styles.progressBarContainer}>
          <div className={styles.progressBar}>
            <div className={styles.progressFill} style={{ width: `${progressPercent}%` }} />
          </div>
          <span className={styles.progressLabel}>{Object.keys(attendanceMap).length}/{totalStudents}</span>
        </div>
      )}

      {/* "Todos presentes" quick action */}
      {hasGroup && hasStudents && !blockedReason && !loadingAttendance && activeTab === 'normal' && (
        <button
          className={styles.allPresentBtn}
          onClick={handleAllPresent}
          type="button"
          aria-label="Marcar todos como presentes"
        >
          <Users size={18} weight="bold" />
          Todos presentes
        </button>
      )}

      {/* Empty / Blocked states */}
      {!hasGroup && (
        <EmptyState icon={Check} title="Selecciona un grupo" message="Elige un grupo para tomar asistencia." />
      )}

      {hasGroup && blockedReason && activeTab !== 'history' && (
        <div className={styles.blockedBanner}>
          <X size={20} weight="bold" />
          <span>{blockedReason}</span>
        </div>
      )}

      {hasGroup && !blockedReason && !hasStudents && activeTab !== 'history' && (
        <EmptyState icon={Check} title="Sin estudiantes" message="Este grupo no tiene estudiantes registrados." />
      )}

      {hasGroup && !blockedReason && hasStudents && loadingAttendance && activeTab !== 'history' && (
        <LoadingSpinner label="Cargando asistencia..." />
      )}

      {/* === TAB: Normal === */}
      {hasGroup && !blockedReason && hasStudents && !loadingAttendance && activeTab === 'normal' && (
        <>
          {/* Mobile: SwipeCard */}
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
                if (currentStudentIndex < totalStudents - 1) setCurrentStudentIndex(i => i + 1);
              }}
            />
          </div>

          {/* Desktop: Table */}
          <div className={styles.desktopTable}>
            <div className={styles.tableHeader}>
              <span className={styles.colAlumno}>Alumno</span>
              <span className={styles.colActions}>Estado</span>
              <span className={styles.colPercent}>%</span>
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
                          aria-label={`Nota para ${student.nombreCompleto}`}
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
                    <div className={styles.colActions}>
                      <button
                        type="button"
                        className={`${styles.statusBtn} ${currentStatus === ATTENDANCE_STATUS.PRESENTE ? styles.statusActiveP : ''}`}
                        onClick={() => handleStatusChange(student.id, ATTENDANCE_STATUS.PRESENTE)}
                        aria-label="Presente"
                        aria-pressed={currentStatus === ATTENDANCE_STATUS.PRESENTE}
                      >P</button>
                      <button
                        type="button"
                        className={`${styles.statusBtn} ${currentStatus === ATTENDANCE_STATUS.AUSENTE ? styles.statusActiveF : ''}`}
                        onClick={() => handleStatusChange(student.id, ATTENDANCE_STATUS.AUSENTE)}
                        aria-label="Falta"
                        aria-pressed={currentStatus === ATTENDANCE_STATUS.AUSENTE}
                      >F</button>
                      <button
                        type="button"
                        className={`${styles.statusBtn} ${currentStatus === ATTENDANCE_STATUS.RETARDO ? styles.statusActiveR : ''}`}
                        onClick={() => handleStatusChange(student.id, ATTENDANCE_STATUS.RETARDO)}
                        aria-label="Retardo"
                        aria-pressed={currentStatus === ATTENDANCE_STATUS.RETARDO}
                      >R</button>
                    </div>
                    <span className={`${styles.colPercent} ${impact.className}`}>
                      {percentage}%
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        </>
      )}

      {/* === TAB: History === */}
      {hasGroup && activeTab === 'history' && (
        <AttendanceHistory groupId={activeGroupId} />
      )}

      {/* Voice FAB */}
      {hasGroup && hasStudents && !blockedReason && activeTab === 'normal' && (
        <button
          className={styles.voiceFab}
          onClick={() => setShowVoice(true)}
          type="button"
          aria-label="Registrar asistencia por voz"
        >
          <Microphone size={24} weight="bold" />
        </button>
      )}

      {/* Voice modal */}
      {showVoice && (
        <div className={styles.voiceOverlay}>
          <div className={styles.voiceModal}>
            <button className={styles.voiceClose} onClick={() => setShowVoice(false)} type="button" aria-label="Cerrar">
              <X size={22} weight="bold" />
            </button>
            <AttendanceVoice
              students={students}
              onIndividualCommand={handleVoiceIndividualCommand}
              onBulkCommand={handleVoiceBulkCommand}
            />
          </div>
        </div>
      )}

      {/* Confirm dialog */}
      <ConfirmDialog
        isOpen={!!confirmDialog}
        onClose={handleCancelBulk}
        onConfirm={handleConfirmBulk}
        title="Modificar asistencia de todos"
        message={confirmDialog ? (
          <span>¿Cambiar todos a <strong>{confirmDialog.status}</strong>?</span>
        ) : ''}
        confirmText="Confirmar"
        cancelText="Cancelar"
        variant="primary"
      />

      {toast && <Toast message={toast.message} variant={toast.variant} onDismiss={() => setToast(null)} />}
    </div>
  );
}
