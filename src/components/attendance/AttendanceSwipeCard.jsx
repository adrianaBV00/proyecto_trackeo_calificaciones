import { useState, useRef, useCallback } from 'react';
import PropTypes from 'prop-types';
import { Check, X } from '@phosphor-icons/react';
import { ATTENDANCE_STATUS } from '../../data/constants.js';
import styles from './AttendanceSwipeCard.module.css';

/** Threshold en px para confirmar acción de swipe */
const SWIPE_THRESHOLD = 80;

/** Máxima rotación en grados durante swipe */
const MAX_ROTATION = 12;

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
 * Intenta vibrar el dispositivo si el API está disponible.
 * @param {number} duration - Duración en ms
 */
function triggerHaptic(duration = 30) {
  if (navigator && navigator.vibrate) {
    navigator.vibrate(duration);
  }
}

/**
 * AttendanceSwipeCard - Tarjeta de asistencia con gestos de swipe para mobile.
 *
 * Swipe derecha = Presente (verde)
 * Swipe izquierda = Falta (rojo)
 * También incluye botones tap como alternativa.
 * Animación de transición al siguiente alumno con spring-back si no alcanza threshold.
 */
export default function AttendanceSwipeCard({
  student,
  currentIndex,
  totalStudents,
  currentStatus,
  onStatusChange,
  onSkip,
}) {
  const [deltaX, setDeltaX] = useState(0);
  const [isSwiping, setIsSwiping] = useState(false);
  const [exitDirection, setExitDirection] = useState(null);

  const startXRef = useRef(0);
  const startYRef = useRef(0);
  const isHorizontalRef = useRef(null);
  const cardRef = useRef(null);

  // Touch start: registrar posición inicial
  const handleTouchStart = useCallback((e) => {
    const touch = e.touches[0];
    startXRef.current = touch.clientX;
    startYRef.current = touch.clientY;
    isHorizontalRef.current = null;
    setIsSwiping(true);
    setExitDirection(null);
  }, []);

  // Touch move: calcular delta X, aplicar transform
  const handleTouchMove = useCallback((e) => {
    if (!isSwiping) return;

    const touch = e.touches[0];
    const dx = touch.clientX - startXRef.current;
    const dy = touch.clientY - startYRef.current;

    // Determine gesture direction on first significant movement
    if (isHorizontalRef.current === null) {
      if (Math.abs(dx) > 10 || Math.abs(dy) > 10) {
        isHorizontalRef.current = Math.abs(dx) > Math.abs(dy);
      }
    }

    // Only handle horizontal swipes
    if (isHorizontalRef.current) {
      e.preventDefault();
      setDeltaX(dx);
    }
  }, [isSwiping]);

  // Touch end: evaluar si pasó el threshold
  const handleTouchEnd = useCallback(() => {
    if (!isSwiping) return;
    setIsSwiping(false);

    if (Math.abs(deltaX) >= SWIPE_THRESHOLD) {
      // Confirmar acción
      triggerHaptic(40);
      const status = deltaX > 0 ? ATTENDANCE_STATUS.PRESENTE : ATTENDANCE_STATUS.AUSENTE;
      setExitDirection(deltaX > 0 ? 'right' : 'left');

      // Notificar y resetear después de la animación de salida
      setTimeout(() => {
        onStatusChange(student.id, status);
        setDeltaX(0);
        setExitDirection(null);
      }, 300);
    } else {
      // Spring back: no alcanzó threshold
      setDeltaX(0);
    }
  }, [isSwiping, deltaX, onStatusChange, student]);

  // Calcular estilos inline durante el swipe
  const rotation = (deltaX / SWIPE_THRESHOLD) * MAX_ROTATION;
  const clampedRotation = Math.max(-MAX_ROTATION, Math.min(MAX_ROTATION, rotation));
  const progress = Math.min(Math.abs(deltaX) / SWIPE_THRESHOLD, 1);

  let backgroundColor = '';
  if (deltaX > 0) {
    // Derecha → verde
    backgroundColor = `rgba(22, 163, 74, ${progress * 0.15})`;
  } else if (deltaX < 0) {
    // Izquierda → rojo
    backgroundColor = `rgba(220, 38, 38, ${progress * 0.15})`;
  }

  const cardStyle = exitDirection
    ? {}
    : {
        transform: `translateX(${deltaX}px) rotate(${clampedRotation}deg)`,
        backgroundColor: backgroundColor || undefined,
      };

  // Hint opacity based on progress
  const leftHintOpacity = deltaX < -20 ? Math.min((Math.abs(deltaX) - 20) / 60, 1) : 0;
  const rightHintOpacity = deltaX > 20 ? Math.min((deltaX - 20) / 60, 1) : 0;

  // Card className
  let cardClassName = styles.card;
  if (!isSwiping && deltaX === 0 && !exitDirection) {
    cardClassName += ` ${styles.springBack}`;
  }
  if (exitDirection === 'right') {
    cardClassName += ` ${styles.exitRight}`;
  }
  if (exitDirection === 'left') {
    cardClassName += ` ${styles.exitLeft}`;
  }

  // Button tap handlers (alternative to swipe)
  const handlePresenteClick = useCallback(() => {
    triggerHaptic(20);
    setExitDirection('right');
    setTimeout(() => {
      onStatusChange(student.id, ATTENDANCE_STATUS.PRESENTE);
      setExitDirection(null);
    }, 300);
  }, [onStatusChange, student]);

  const handleFaltaClick = useCallback(() => {
    triggerHaptic(20);
    setExitDirection('left');
    setTimeout(() => {
      onStatusChange(student.id, ATTENDANCE_STATUS.AUSENTE);
      setExitDirection(null);
    }, 300);
  }, [onStatusChange, student]);

  const handleRetardoClick = useCallback(() => {
    triggerHaptic(20);
    onStatusChange(student.id, ATTENDANCE_STATUS.RETARDO);
  }, [onStatusChange, student]);

  const handleSkipClick = useCallback(() => {
    if (onSkip) onSkip();
  }, [onSkip]);

  return (
    <div className={styles.container}>
      <p className={styles.progress}>
        {currentIndex + 1} de {totalStudents}
      </p>

      <div className={styles.cardWrapper}>
        <div
          ref={cardRef}
          className={cardClassName}
          style={cardStyle}
          onTouchStart={handleTouchStart}
          onTouchMove={handleTouchMove}
          onTouchEnd={handleTouchEnd}
        >
          {/* Swipe direction hints */}
          <span
            className={`${styles.swipeHint} ${styles.swipeHintLeft}`}
            style={{ opacity: leftHintOpacity }}
            aria-hidden="true"
          >
            ✕ Falta
          </span>
          <span
            className={`${styles.swipeHint} ${styles.swipeHintRight}`}
            style={{ opacity: rightHintOpacity }}
            aria-hidden="true"
          >
            ✓ Presente
          </span>

          <div className={styles.avatar}>{getInitials(student.nombreCompleto)}</div>
          <h3 className={styles.name}>{student.nombreCompleto}</h3>
          <span className={styles.subtitle}>#{student.numeroDeLista}</span>
          <span className={styles.status}>
            {currentStatus
              ? currentStatus.charAt(0).toUpperCase() + currentStatus.slice(1)
              : 'Sin registrar'}
          </span>
        </div>
      </div>

      <p className={styles.swipeInstruction}>
        ← Desliza para Falta | Desliza para Presente →
      </p>

      {/* Fallback buttons for tap */}
      <div className={styles.buttons}>
        <button
          className={`${styles.btn} ${styles.btnFalta}`}
          onClick={handleFaltaClick}
          type="button"
          aria-label="Marcar falta"
        >
          <X size={22} weight="bold" /> Falta
        </button>
        <button
          className={`${styles.btn} ${styles.btnPresente}`}
          onClick={handlePresenteClick}
          type="button"
          aria-label="Marcar presente"
        >
          <Check size={22} weight="bold" /> Presente
        </button>
      </div>

      <div className={styles.secondaryButtons}>
        <button
          className={`${styles.secBtn} ${styles.secBtnRetardo}`}
          onClick={handleRetardoClick}
          type="button"
        >
          Retardo
        </button>
        <button
          className={`${styles.secBtn} ${styles.secBtnSaltar}`}
          onClick={handleSkipClick}
          type="button"
        >
          Saltar →
        </button>
      </div>
    </div>
  );
}

AttendanceSwipeCard.propTypes = {
  /** Objeto del estudiante actual */
  student: PropTypes.shape({
    id: PropTypes.string.isRequired,
    nombreCompleto: PropTypes.string.isRequired,
    numeroDeLista: PropTypes.number.isRequired,
  }).isRequired,
  /** Índice actual (0-based) */
  currentIndex: PropTypes.number.isRequired,
  /** Total de estudiantes */
  totalStudents: PropTypes.number.isRequired,
  /** Estado actual de asistencia para este estudiante */
  currentStatus: PropTypes.string,
  /** Callback al cambiar estado: (studentId, status) => void */
  onStatusChange: PropTypes.func.isRequired,
  /** Callback al saltar estudiante */
  onSkip: PropTypes.func,
};
