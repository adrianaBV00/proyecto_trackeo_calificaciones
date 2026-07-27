import { useState, useEffect, useCallback, useRef } from 'react';
import PropTypes from 'prop-types';
import { Play, Pause, ArrowCounterClockwise } from '@phosphor-icons/react';
import { useTemporizador } from '../../hooks/useTemporizador.js';
import { LIMITS_NUEVOS } from '../../data/constants.js';
import styles from './Temporizador.module.css';

/**
 * Componente cronómetro regresivo para Modo Clase Vivo.
 * Muestra cuenta regresiva en formato MM:SS con botones de 48×48px.
 * Al llegar a 0 reproduce alerta sonora (Web Audio API) y animación pulsante de 3s.
 */
export default function Temporizador({ duracionInicial = 5 }) {
  const [duracionInput, setDuracionInput] = useState(duracionInicial);
  const [finalizando, setFinalizando] = useState(false);
  const finAnimTimeoutRef = useRef(null);

  const {
    segundosRestantes,
    isRunning,
    iniciar,
    pausar,
    reiniciar,
    onFinalizar
  } = useTemporizador(duracionInput);

  /**
   * Reproduce un beep usando Web Audio API.
   */
  const reproducirAlerta = useCallback(() => {
    try {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (!AudioContext) return;

      const ctx = new AudioContext();
      const oscillator = ctx.createOscillator();
      const gainNode = ctx.createGain();

      oscillator.connect(gainNode);
      gainNode.connect(ctx.destination);

      oscillator.type = 'sine';
      oscillator.frequency.setValueAtTime(880, ctx.currentTime);
      gainNode.gain.setValueAtTime(0.5, ctx.currentTime);
      gainNode.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.8);

      oscillator.start(ctx.currentTime);
      oscillator.stop(ctx.currentTime + 0.8);

      // Segundo beep
      const osc2 = ctx.createOscillator();
      const gain2 = ctx.createGain();
      osc2.connect(gain2);
      gain2.connect(ctx.destination);
      osc2.type = 'sine';
      osc2.frequency.setValueAtTime(1100, ctx.currentTime + 0.9);
      gain2.gain.setValueAtTime(0.5, ctx.currentTime + 0.9);
      gain2.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 1.7);
      osc2.start(ctx.currentTime + 0.9);
      osc2.stop(ctx.currentTime + 1.7);
    } catch {
      // Silently ignore audio errors (e.g., autoplay policy)
    }
  }, []);

  // Registrar callback de finalización
  useEffect(() => {
    onFinalizar(() => {
      reproducirAlerta();
      setFinalizando(true);

      finAnimTimeoutRef.current = setTimeout(() => {
        setFinalizando(false);
      }, LIMITS_NUEVOS.ANIMACION_FIN_TEMPORIZADOR_MS);
    });
  }, [onFinalizar, reproducirAlerta]);

  // Cleanup timeout al desmontar
  useEffect(() => {
    return () => {
      if (finAnimTimeoutRef.current) {
        clearTimeout(finAnimTimeoutRef.current);
      }
    };
  }, []);

  const handleDuracionChange = (e) => {
    const val = parseInt(e.target.value, 10);
    if (!isNaN(val)) {
      const clamped = Math.max(
        LIMITS_NUEVOS.TEMPORIZADOR_MIN_MINUTOS,
        Math.min(LIMITS_NUEVOS.TEMPORIZADOR_MAX_MINUTOS, val)
      );
      setDuracionInput(clamped);
    }
  };

  const handleReiniciar = () => {
    setFinalizando(false);
    if (finAnimTimeoutRef.current) {
      clearTimeout(finAnimTimeoutRef.current);
    }
    reiniciar(duracionInput);
  };

  // Formatear segundos a MM:SS
  const minutos = Math.floor(segundosRestantes / 60);
  const segundos = segundosRestantes % 60;
  const tiempoFormateado = `${String(minutos).padStart(2, '0')}:${String(segundos).padStart(2, '0')}`;

  const displayClass = `${styles.display} ${finalizando ? styles.finalizando : ''}`;

  return (
    <div className={styles.container}>
      <h3 className={styles.titulo}>Temporizador</h3>

      <div className={displayClass}>
        <span className={styles.tiempo}>{tiempoFormateado}</span>
      </div>

      {!isRunning && segundosRestantes === duracionInput * 60 && (
        <div className={styles.inputGroup}>
          <label htmlFor="duracion-input" className={styles.inputLabel}>
            Minutos:
          </label>
          <input
            id="duracion-input"
            type="number"
            min={LIMITS_NUEVOS.TEMPORIZADOR_MIN_MINUTOS}
            max={LIMITS_NUEVOS.TEMPORIZADOR_MAX_MINUTOS}
            value={duracionInput}
            onChange={handleDuracionChange}
            className={styles.input}
            disabled={isRunning}
          />
        </div>
      )}

      <div className={styles.botones}>
        {!isRunning ? (
          <button
            type="button"
            className={styles.boton}
            onClick={iniciar}
            aria-label="Iniciar temporizador"
            title="Iniciar"
            disabled={segundosRestantes <= 0}
          >
            <Play size={24} weight="fill" aria-hidden="true" />
          </button>
        ) : (
          <button
            type="button"
            className={`${styles.boton} ${styles.botonPausar}`}
            onClick={pausar}
            aria-label="Pausar temporizador"
            title="Pausar"
          >
            <Pause size={24} weight="fill" aria-hidden="true" />
          </button>
        )}

        <button
          type="button"
          className={`${styles.boton} ${styles.botonReiniciar}`}
          onClick={handleReiniciar}
          aria-label="Reiniciar temporizador"
          title="Reiniciar"
        >
          <ArrowCounterClockwise size={24} weight="bold" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}

Temporizador.propTypes = {
  duracionInicial: PropTypes.number,
};
