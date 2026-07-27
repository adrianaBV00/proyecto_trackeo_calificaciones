import { useState, useEffect, useRef, useCallback } from 'react';
import PropTypes from 'prop-types';
import { Shuffle, ArrowCounterClockwise } from '@phosphor-icons/react';
import { useSelectorAleatorio } from '../../hooks/useSelectorAleatorio.js';
import { LIMITS_NUEVOS } from '../../data/constants.js';
import styles from './SelectorAleatorio.module.css';

/**
 * Componente Selector Aleatorio para Modo Clase Vivo.
 * Animación de ~2s al seleccionar, muestra nombre en font ≥24px.
 * Botón "Reiniciar ronda" cuando se completa la ronda o manualmente.
 */
export default function SelectorAleatorio({ estudianteIds, obtenerNombre, onSeleccionado }) {
  const {
    seleccionado,
    excluidos,
    seleccionar,
    reiniciarRonda,
    rondaCompleta
  } = useSelectorAleatorio(estudianteIds);

  const [animando, setAnimando] = useState(false);
  const [nombreAnimacion, setNombreAnimacion] = useState('');
  const [mostrarResultado, setMostrarResultado] = useState(false);
  const animIntervalRef = useRef(null);
  const animTimeoutRef = useRef(null);

  /**
   * Genera efecto de shuffling: muestra nombres aleatorios rápidamente
   * durante ~2s y luego revela el seleccionado.
   */
  const handleSeleccionar = useCallback(() => {
    if (animando || rondaCompleta || estudianteIds.length === 0) return;

    setAnimando(true);
    setMostrarResultado(false);

    // Empezar animación de shuffle
    const disponibles = estudianteIds.filter(id => !excluidos.includes(id));
    let counter = 0;
    const totalCycles = 15;

    animIntervalRef.current = setInterval(() => {
      const randomIdx = Math.floor(Math.random() * disponibles.length);
      const id = disponibles[randomIdx];
      setNombreAnimacion(obtenerNombre ? obtenerNombre(id) : id);
      counter++;

      if (counter >= totalCycles) {
        clearInterval(animIntervalRef.current);
        animIntervalRef.current = null;
      }
    }, LIMITS_NUEVOS.ANIMACION_SELECTOR_MS / totalCycles);

    // Después de 2s, revelar el resultado real
    animTimeoutRef.current = setTimeout(() => {
      seleccionar();
      setAnimando(false);
      setMostrarResultado(true);
    }, LIMITS_NUEVOS.ANIMACION_SELECTOR_MS);
  }, [animando, rondaCompleta, estudianteIds, excluidos, seleccionar, obtenerNombre]);

  // Notificar al padre cuando se selecciona un estudiante
  useEffect(() => {
    if (seleccionado && mostrarResultado && onSeleccionado) {
      onSeleccionado(seleccionado);
    }
  }, [seleccionado, mostrarResultado, onSeleccionado]);

  // Cleanup al desmontar
  useEffect(() => {
    return () => {
      if (animIntervalRef.current) clearInterval(animIntervalRef.current);
      if (animTimeoutRef.current) clearTimeout(animTimeoutRef.current);
    };
  }, []);

  const handleReiniciarRonda = () => {
    reiniciarRonda();
    setMostrarResultado(false);
    setNombreAnimacion('');
  };

  const nombreSeleccionado = seleccionado && obtenerNombre
    ? obtenerNombre(seleccionado)
    : seleccionado;

  const restantes = estudianteIds.length - excluidos.length;
  const total = estudianteIds.length;

  return (
    <div className={styles.container}>
      <h3 className={styles.titulo}>Selector Aleatorio</h3>

      <div className={styles.contador}>
        <span className={styles.contadorTexto}>
          {restantes} de {total} disponibles
        </span>
      </div>

      <div className={`${styles.display} ${animando ? styles.shuffling : ''}`}>
        {animando && (
          <span className={styles.nombreAnimacion}>{nombreAnimacion}</span>
        )}
        {!animando && mostrarResultado && seleccionado && (
          <span className={styles.nombreResultado}>{nombreSeleccionado}</span>
        )}
        {!animando && !mostrarResultado && !rondaCompleta && (
          <span className={styles.placeholder}>Toca para seleccionar</span>
        )}
        {!animando && rondaCompleta && (
          <span className={styles.rondaCompletaMsg}>¡Ronda completa!</span>
        )}
      </div>

      <div className={styles.botones}>
        <button
          type="button"
          className={styles.botonSeleccionar}
          onClick={handleSeleccionar}
          disabled={animando || rondaCompleta || estudianteIds.length === 0}
          aria-label="Seleccionar estudiante al azar"
          title="Seleccionar"
        >
          <Shuffle size={24} weight="bold" aria-hidden="true" />
          <span className={styles.botonTexto}>Seleccionar</span>
        </button>

        {(rondaCompleta || excluidos.length > 0) && (
          <button
            type="button"
            className={styles.botonReiniciar}
            onClick={handleReiniciarRonda}
            disabled={animando}
            aria-label="Reiniciar ronda"
            title="Reiniciar ronda"
          >
            <ArrowCounterClockwise size={24} weight="bold" aria-hidden="true" />
            <span className={styles.botonTexto}>Reiniciar ronda</span>
          </button>
        )}
      </div>
    </div>
  );
}

SelectorAleatorio.propTypes = {
  /** Array de IDs de estudiantes del grupo */
  estudianteIds: PropTypes.arrayOf(PropTypes.string).isRequired,
  /** Función que recibe un ID y devuelve el nombre del estudiante */
  obtenerNombre: PropTypes.func,
  /** Callback cuando se selecciona un estudiante (recibe ID) */
  onSeleccionado: PropTypes.func,
};
