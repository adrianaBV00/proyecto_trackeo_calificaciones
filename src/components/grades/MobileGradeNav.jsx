import { useRef, useCallback, useState, useEffect } from 'react';
import PropTypes from 'prop-types';
import { CaretLeft, CaretRight } from '@phosphor-icons/react';
import styles from './MobileGradeNav.module.css';

/**
 * Umbral mínimo de desplazamiento en px para considerar un swipe válido.
 */
const SWIPE_THRESHOLD = 50;

/**
 * Componente de navegación móvil entre tarjetas de alumnos.
 * Incluye botones prev/next, indicador de posición "X de N",
 * y detección de gestos swipe (touchstart/touchmove/touchend).
 */
export default function MobileGradeNav({
  currentIndex,
  total,
  onPrev,
  onNext,
  children,
}) {
  const touchStartX = useRef(null);
  const touchCurrentX = useRef(null);
  const swipeAreaRef = useRef(null);
  const [showSaveConfirm, setShowSaveConfirm] = useState(false);

  const isFirst = currentIndex <= 0;
  const isLast = currentIndex >= total - 1;

  // Muestra confirmación visual de guardado al navegar
  const showSaveAnimation = useCallback(() => {
    setShowSaveConfirm(true);
  }, []);

  useEffect(() => {
    if (showSaveConfirm) {
      const timer = setTimeout(() => setShowSaveConfirm(false), 1500);
      return () => clearTimeout(timer);
    }
  }, [showSaveConfirm]);

  const handlePrev = useCallback(() => {
    if (!isFirst && onPrev) {
      showSaveAnimation();
      onPrev();
    }
  }, [isFirst, onPrev, showSaveAnimation]);

  const handleNext = useCallback(() => {
    if (!isLast && onNext) {
      showSaveAnimation();
      onNext();
    }
  }, [isLast, onNext, showSaveAnimation]);

  const handleTouchStart = useCallback((e) => {
    const touch = e.touches[0];
    touchStartX.current = touch.clientX;
    touchCurrentX.current = touch.clientX;
  }, []);

  const handleTouchMove = useCallback((e) => {
    if (touchStartX.current === null) return;
    touchCurrentX.current = e.touches[0].clientX;
  }, []);

  const handleTouchEnd = useCallback(() => {
    if (touchStartX.current === null) return;

    const deltaX = touchCurrentX.current - touchStartX.current;

    if (Math.abs(deltaX) >= SWIPE_THRESHOLD) {
      if (deltaX < 0 && !isLast) {
        // Swipe izquierda → siguiente
        showSaveAnimation();
        onNext();
      } else if (deltaX > 0 && !isFirst) {
        // Swipe derecha → anterior
        showSaveAnimation();
        onPrev();
      }
    }

    // Reset
    touchStartX.current = null;
    touchCurrentX.current = null;
  }, [isFirst, isLast, onPrev, onNext, showSaveAnimation]);

  return (
    <div className={styles.container}>
      {/* Barra de navegación */}
      <nav className={styles.navigation} aria-label="Navegación entre alumnos">
        <button
          type="button"
          className={styles.navButton}
          onClick={handlePrev}
          disabled={isFirst}
          aria-label="Alumno anterior"
        >
          <CaretLeft size={22} weight="bold" />
        </button>

        <span className={styles.indicator} aria-live="polite" aria-atomic="true">
          {currentIndex + 1} de {total}
        </span>

        <button
          type="button"
          className={styles.navButton}
          onClick={handleNext}
          disabled={isLast}
          aria-label="Alumno siguiente"
        >
          <CaretRight size={22} weight="bold" />
        </button>
      </nav>

      {/* Área con soporte de swipe */}
      <div
        ref={swipeAreaRef}
        className={styles.swipeArea}
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
        role="region"
        aria-label={`Tarjeta del alumno ${currentIndex + 1} de ${total}`}
      >
        {children}
      </div>

      {/* Confirmación visual de guardado */}
      {showSaveConfirm && (
        <div className={styles.saveConfirmation} role="status" aria-live="polite">
          Guardado ✓
        </div>
      )}
    </div>
  );
}

MobileGradeNav.propTypes = {
  /** Índice actual del alumno (0-based) */
  currentIndex: PropTypes.number.isRequired,
  /** Total de alumnos */
  total: PropTypes.number.isRequired,
  /** Callback al navegar al alumno anterior */
  onPrev: PropTypes.func.isRequired,
  /** Callback al navegar al alumno siguiente */
  onNext: PropTypes.func.isRequired,
  /** Contenido (tarjeta del alumno actual) */
  children: PropTypes.node,
};
