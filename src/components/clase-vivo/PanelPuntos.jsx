import PropTypes from 'prop-types';
import { ThumbsUp, ThumbsDown } from '@phosphor-icons/react';
import { LIMITS_NUEVOS } from '../../data/constants.js';
import styles from './PanelPuntos.module.css';

/**
 * Panel de registro rápido de puntos para Modo Clase Vivo.
 * Muestra botones de sticker positivo/negativo (48×48px) para el estudiante seleccionado.
 * Historial de los últimos 10 registros de la sesión actual.
 */
export default function PanelPuntos({
  estudianteSeleccionado,
  nombreEstudiante,
  historial = [],
  onRegistrarPunto
}) {
  const handlePositivo = () => {
    if (!estudianteSeleccionado) return;
    const registro = {
      estudianteId: estudianteSeleccionado,
      nombre: nombreEstudiante || estudianteSeleccionado,
      esPositivo: true,
      tipoStickerId: 'participacion_positiva',
      categoria: 'participacion',
      fechaHora: new Date().toISOString(),
    };
    onRegistrarPunto(registro);
  };

  const handleNegativo = () => {
    if (!estudianteSeleccionado) return;
    const registro = {
      estudianteId: estudianteSeleccionado,
      nombre: nombreEstudiante || estudianteSeleccionado,
      esPositivo: false,
      tipoStickerId: 'participacion_negativa',
      categoria: 'participacion',
      fechaHora: new Date().toISOString(),
    };
    onRegistrarPunto(registro);
  };

  // Mostrar solo los últimos 10 registros
  const historialLimitado = historial.slice(-LIMITS_NUEVOS.MAX_HISTORIAL_SESION);
  // Mostrar más recientes primero
  const historialOrdenado = [...historialLimitado].reverse();

  const formatHora = (fechaHora) => {
    try {
      const date = new Date(fechaHora);
      return date.toLocaleTimeString('es-MX', { hour: '2-digit', minute: '2-digit' });
    } catch {
      return '--:--';
    }
  };

  return (
    <div className={styles.container}>
      <h3 className={styles.titulo}>Puntos de Sesión</h3>

      {estudianteSeleccionado ? (
        <div className={styles.accionesContainer}>
          <p className={styles.nombreEstudiante}>{nombreEstudiante || 'Estudiante'}</p>
          <div className={styles.botones}>
            <button
              type="button"
              className={`${styles.boton} ${styles.botonPositivo}`}
              onClick={handlePositivo}
              aria-label="Registrar punto positivo"
              title="Punto positivo"
            >
              <ThumbsUp size={24} weight="fill" aria-hidden="true" />
            </button>
            <button
              type="button"
              className={`${styles.boton} ${styles.botonNegativo}`}
              onClick={handleNegativo}
              aria-label="Registrar punto negativo"
              title="Punto negativo"
            >
              <ThumbsDown size={24} weight="fill" aria-hidden="true" />
            </button>
          </div>
        </div>
      ) : (
        <p className={styles.placeholder}>
          Selecciona un estudiante para registrar puntos
        </p>
      )}

      <div className={styles.historialContainer}>
        <h4 className={styles.historialTitulo}>
          Últimos registros ({historialLimitado.length})
        </h4>
        {historialOrdenado.length === 0 ? (
          <p className={styles.historialVacio}>Sin registros en esta sesión</p>
        ) : (
          <ul className={styles.historialLista}>
            {historialOrdenado.map((registro, idx) => (
              <li key={`${registro.fechaHora}-${idx}`} className={styles.historialItem}>
                <span className={styles.historialNombre}>{registro.nombre}</span>
                <span className={registro.esPositivo ? styles.historialPositivo : styles.historialNegativo}>
                  {registro.esPositivo ? '+' : '−'}
                </span>
                <span className={styles.historialHora}>{formatHora(registro.fechaHora)}</span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

PanelPuntos.propTypes = {
  /** ID del estudiante actualmente seleccionado */
  estudianteSeleccionado: PropTypes.string,
  /** Nombre del estudiante seleccionado */
  nombreEstudiante: PropTypes.string,
  /** Historial de registros de la sesión actual */
  historial: PropTypes.arrayOf(PropTypes.shape({
    estudianteId: PropTypes.string.isRequired,
    nombre: PropTypes.string.isRequired,
    esPositivo: PropTypes.bool.isRequired,
    fechaHora: PropTypes.string.isRequired,
  })),
  /** Callback al registrar un punto, recibe el objeto registro */
  onRegistrarPunto: PropTypes.func.isRequired,
};
