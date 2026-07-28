import { useState, useEffect, useRef } from 'react';
import PropTypes from 'prop-types';
import { CalendarBlank, GearSix } from '@phosphor-icons/react';
import { useNavigate } from 'react-router-dom';
import usePeriodosGlobales from '../../hooks/usePeriodosGlobales.js';
import styles from './PeriodoSelector.module.css';

/**
 * Genera una abreviatura corta para el nombre del periodo.
 * "Bimestre 1" → "B1", "Trimestre 2" → "T2", "Semestre 1" → "S1", "Cuatrimestre 3" → "C3"
 * @param {string} nombre
 * @returns {string}
 */
function getAbreviatura(nombre) {
  if (!nombre) return '';
  const parts = nombre.split(' ');
  if (parts.length >= 2) {
    return `${parts[0][0].toUpperCase()}${parts[1]}`;
  }
  return nombre.slice(0, 3);
}

/**
 * Determina el estado temporal de un periodo relativo a hoy.
 * @param {{ fechaInicio?: string, fechaFin?: string }} periodo
 * @returns {'pasado' | 'actual' | 'futuro' | null}
 */
function getEstadoPeriodo(periodo) {
  if (!periodo?.fechaInicio || !periodo?.fechaFin) return null;
  const hoy = new Date().toISOString().split('T')[0];
  if (hoy > periodo.fechaFin) return 'pasado';
  if (hoy >= periodo.fechaInicio && hoy <= periodo.fechaFin) return 'actual';
  return 'futuro';
}

/**
 * Formatea fechas para tooltip: "1 Sep - 30 Nov"
 * @param {string} fechaInicio - ISO date
 * @param {string} fechaFin - ISO date
 * @returns {string}
 */
function formatRangoCorto(fechaInicio, fechaFin) {
  if (!fechaInicio || !fechaFin) return '';
  const MESES = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'];
  const [, mI, dI] = fechaInicio.split('-').map(Number);
  const [, mF, dF] = fechaFin.split('-').map(Number);
  return `${dI} ${MESES[mI - 1]} – ${dF} ${MESES[mF - 1]}`;
}

/**
 * Selector de periodo dinámico.
 * Lee los periodos configurados del ciclo escolar activo y se adapta:
 * - Muestra los periodos con la terminología elegida por el maestro
 * - Adapta su layout según la cantidad de periodos (2-3: texto completo, 5: abreviatura)
 * - Indica visualmente el periodo actual, pasado y futuro
 * - Muestra tooltip con rango de fechas
 * - Ofrece enlace a configuración si no hay ciclo configurado
 */
export default function PeriodoSelector({ activePeriodoId, onChange }) {
  const navigate = useNavigate();
  const { periodos, periodoActivo, esFallback, loading } = usePeriodosGlobales();
  const [tooltipPeriodo, setTooltipPeriodo] = useState(null);
  const tooltipTimeoutRef = useRef(null);
  const containerRef = useRef(null);

  // Auto-seleccionar el periodo actual al cargar (mejora #11)
  // Solo si no hay periodo seleccionado o el seleccionado ya no existe
  useEffect(() => {
    if (loading || !periodoActivo) return;

    // Si no hay periodo seleccionado, auto-seleccionar el actual
    if (!activePeriodoId) {
      const periodoId = periodoActivo.id != null ? String(periodoActivo.id) : '';
      onChange(periodoId);
      return;
    }

    // Si el periodo seleccionado no existe en la lista actual, resetear
    const exists = periodos.some(p => String(p.id) === String(activePeriodoId));
    if (!exists && activePeriodoId !== '') {
      const periodoId = periodoActivo.id != null ? String(periodoActivo.id) : '';
      onChange(periodoId);
    }
  }, [loading, periodoActivo, periodos, activePeriodoId, onChange]);

  // Tooltip handlers
  function handlePointerEnter(periodo) {
    clearTimeout(tooltipTimeoutRef.current);
    setTooltipPeriodo(periodo);
  }

  function handlePointerLeave() {
    tooltipTimeoutRef.current = setTimeout(() => {
      setTooltipPeriodo(null);
    }, 200);
  }

  // Estado: sin ciclo configurado — no mostrar bimestres de fallback
  // Solo mostrar periodos reales que el maestro configuró
  if (!loading && esFallback) {
    return (
      <button
        className={styles.configCta}
        onClick={() => navigate('/configuracion?seccion=ciclo')}
        type="button"
        aria-label="Configurar ciclo escolar"
      >
        <GearSix size={16} weight="regular" />
        <span>Configurar periodos</span>
      </button>
    );
  }

  if (!loading && periodos.length === 0) {
    return (
      <button
        className={styles.configCta}
        onClick={() => navigate('/configuracion?seccion=ciclo')}
        type="button"
        aria-label="Configurar ciclo escolar"
      >
        <CalendarBlank size={16} weight="regular" />
        <span>Configura tu ciclo</span>
      </button>
    );
  }

  if (loading) {
    return (
      <div className={styles.container} aria-label="Cargando periodos...">
        <div className={styles.skeleton} />
        <div className={styles.skeleton} />
        <div className={styles.skeleton} />
      </div>
    );
  }

  // Determinar si usar abreviaturas (mejora #2: responsive por cantidad)
  const useCompact = periodos.length > 3;

  return (
    <div
      className={`${styles.container} ${useCompact ? styles.compact : ''}`}
      role="group"
      aria-label="Selector de periodo"
      ref={containerRef}
    >
      {/* Opción "Todos" */}
      <button
        type="button"
        className={`${styles.chip} ${activePeriodoId === '' ? styles.active : ''}`}
        onClick={() => onChange('')}
        aria-pressed={activePeriodoId === ''}
      >
        <span className={styles.chipLabel}>Todos</span>
      </button>

      {/* Periodos dinámicos */}
      {periodos.map((periodo) => {
        const periodoIdStr = String(periodo.id);
        const isActive = String(activePeriodoId) === periodoIdStr;
        const estado = getEstadoPeriodo(periodo);
        const label = useCompact ? getAbreviatura(periodo.nombre) : periodo.nombre;
        const estadoSuffix = estado === 'actual' ? ' (actual)' : estado === 'pasado' ? ' (cerrado)' : '';
        const tooltipText = formatRangoCorto(periodo.fechaInicio, periodo.fechaFin);

        return (
          <div
            key={periodo.id}
            className={styles.chipWrapper}
            onPointerEnter={() => handlePointerEnter(periodo)}
            onPointerLeave={handlePointerLeave}
          >
            <button
              type="button"
              className={`
                ${styles.chip}
                ${isActive ? styles.active : ''}
                ${estado === 'actual' ? styles.current : ''}
                ${estado === 'pasado' ? styles.past : ''}
                ${estado === 'futuro' ? styles.future : ''}
              `}
              onClick={() => onChange(periodoIdStr)}
              aria-pressed={isActive}
              aria-label={`${periodo.nombre}${estadoSuffix}${tooltipText ? `. ${tooltipText}` : ''}`}
              title={`${periodo.nombre}${estadoSuffix} · ${tooltipText}`}
            >
              {/* Indicador de estado (punto) — mejora #12 */}
              {estado && (
                <span className={`${styles.estadoDot} ${styles[`dot_${estado}`]}`} aria-hidden="true" />
              )}
              <span className={styles.chipLabel}>{label}</span>
              {/* Contexto temporal inline en desktop — mejora #14 */}
              {!useCompact && estado === 'actual' && (
                <span className={styles.chipSuffix}>actual</span>
              )}
            </button>

            {/* Tooltip con fechas — mejora #9 */}
            {tooltipPeriodo?.id === periodo.id && tooltipText && (
              <div className={styles.tooltip} role="tooltip">
                <span className={styles.tooltipName}>{periodo.nombre}</span>
                <span className={styles.tooltipDates}>{tooltipText}</span>
              </div>
            )}
          </div>
        );
      })}

      {/* Indicador de fallback — mejora #5 */}
      {esFallback && (
        <button
          type="button"
          className={styles.configHint}
          onClick={() => navigate('/configuracion')}
          aria-label="Periodos por defecto. Ir a configuración para personalizar."
          title="Periodos por defecto. Toca para configurar tu ciclo escolar."
        >
          <GearSix size={14} weight="regular" />
        </button>
      )}
    </div>
  );
}

PeriodoSelector.propTypes = {
  activePeriodoId: PropTypes.oneOfType([PropTypes.string, PropTypes.number]),
  onChange: PropTypes.func.isRequired,
};

PeriodoSelector.defaultProps = {
  activePeriodoId: '',
};
