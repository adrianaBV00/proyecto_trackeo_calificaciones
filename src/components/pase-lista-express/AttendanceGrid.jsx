import PropTypes from 'prop-types';
import { CheckCircle, XCircle, Clock } from '@phosphor-icons/react';
import { ATTENDANCE_STATUS } from '../../data/constants.js';
import { BAPIndicator } from '../bap';
import styles from './AttendanceGrid.module.css';

/**
 * Abrevia el nombre completo del estudiante: primer nombre + primer apellido.
 * "Juan Carlos Pérez López" → "Juan Pérez"
 * @param {string} nombreCompleto
 * @returns {string}
 */
function abreviarNombre(nombreCompleto) {
  const partes = nombreCompleto.trim().split(/\s+/);
  if (partes.length <= 1) return nombreCompleto;
  if (partes.length === 2) return partes.join(' ');
  // Primer nombre + primer apellido (asumimos estructura: nombre(s) + apellido(s))
  // Para nombres mexicanos: primer nombre + primer apellido (penúltima palabra si hay 4+, sino segunda)
  const primerNombre = partes[0];
  // Si hay 3 partes: nombre + apellido1 + apellido2 → nombre + apellido1
  // Si hay 4+: nombre1 + nombre2 + apellido1 + apellido2 → nombre1 + apellido1
  const primerApellido = partes.length >= 4 ? partes[2] : partes[1];
  return `${primerNombre} ${primerApellido}`;
}

/**
 * Cuadrícula de pase de lista express.
 * Muestra hasta 60 alumnos en una sola pantalla sin scroll.
 * Cada celda tiene nombre abreviado y 3 botones de estado (48×48px).
 * Para grupos >40, las celdas se reducen manteniendo targets mínimos de 44px.
 */
export default function AttendanceGrid({ estudiantes, estados, onEstadoChange, bapMap = {}, onBAPClick }) {
  const esGrupoGrande = estudiantes.length > 40;

  return (
    <div
      className={`${styles.grid} ${esGrupoGrande ? styles.gridGrande : ''}`}
      role="grid"
      aria-label="Cuadrícula de asistencia"
    >
      {estudiantes.map((estudiante) => {
        const estadoActual = estados[estudiante.id] || ATTENDANCE_STATUS.PRESENTE;

        return (
          <div
            key={estudiante.id}
            className={`${styles.celda} ${styles[estadoActual]}`}
            role="row"
          >
            <span className={styles.nombre} title={estudiante.nombreCompleto}>
              {abreviarNombre(estudiante.nombreCompleto)}
              <BAPIndicator
                tieneBAP={(bapMap[estudiante.id] || 0) > 0}
                totalActivas={bapMap[estudiante.id] || 0}
                onClick={onBAPClick ? () => onBAPClick(estudiante.id) : undefined}
              />
            </span>
            <div className={styles.botones} role="group" aria-label={`Estado de ${estudiante.nombreCompleto}`}>
              <button
                type="button"
                className={`${styles.botonEstado} ${styles.botonPresente} ${estadoActual === ATTENDANCE_STATUS.PRESENTE ? styles.activo : ''}`}
                onClick={() => onEstadoChange(estudiante.id, ATTENDANCE_STATUS.PRESENTE)}
                aria-label="Presente"
                aria-pressed={estadoActual === ATTENDANCE_STATUS.PRESENTE}
              >
                <CheckCircle size={esGrupoGrande ? 18 : 20} weight="bold" aria-hidden="true" />
              </button>
              <button
                type="button"
                className={`${styles.botonEstado} ${styles.botonAusente} ${estadoActual === ATTENDANCE_STATUS.AUSENTE ? styles.activo : ''}`}
                onClick={() => onEstadoChange(estudiante.id, ATTENDANCE_STATUS.AUSENTE)}
                aria-label="Ausente"
                aria-pressed={estadoActual === ATTENDANCE_STATUS.AUSENTE}
              >
                <XCircle size={esGrupoGrande ? 18 : 20} weight="bold" aria-hidden="true" />
              </button>
              <button
                type="button"
                className={`${styles.botonEstado} ${styles.botonRetardo} ${estadoActual === ATTENDANCE_STATUS.RETARDO ? styles.activo : ''}`}
                onClick={() => onEstadoChange(estudiante.id, ATTENDANCE_STATUS.RETARDO)}
                aria-label="Retardo"
                aria-pressed={estadoActual === ATTENDANCE_STATUS.RETARDO}
              >
                <Clock size={esGrupoGrande ? 18 : 20} weight="bold" aria-hidden="true" />
              </button>
            </div>
          </div>
        );
      })}
    </div>
  );
}

AttendanceGrid.propTypes = {
  /** Lista de estudiantes del grupo */
  estudiantes: PropTypes.arrayOf(
    PropTypes.shape({
      id: PropTypes.string.isRequired,
      nombreCompleto: PropTypes.string.isRequired,
    })
  ).isRequired,
  /** Mapa de estados: { [estudianteId]: 'presente' | 'ausente' | 'retardo' } */
  estados: PropTypes.objectOf(
    PropTypes.oneOf(Object.values(ATTENDANCE_STATUS))
  ).isRequired,
  /** Callback al cambiar estado: (estudianteId, nuevoEstado) => void */
  onEstadoChange: PropTypes.func.isRequired,
  /** Mapa de BAP activas: { [estudianteId]: number } */
  bapMap: PropTypes.objectOf(PropTypes.number),
  /** Callback al hacer clic en indicador BAP: (estudianteId) => void */
  onBAPClick: PropTypes.func,
};
