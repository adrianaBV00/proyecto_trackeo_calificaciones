import PropTypes from 'prop-types';
import { GraduationCap, Users } from '@phosphor-icons/react';
import styles from './GroupCard.module.css';

/**
 * Tarjeta informativa de un grupo.
 * Muestra nombre, grado, promedio, bimestre, alumnos,
 * progreso del curso y semáforo de calificaciones.
 */
export default function GroupCard({
  group,
  bimestre,
  courseProgress,
  isActive,
  onSelect,
}) {
  const totalSemaforo = group.destacado + group.enDesarrollo + group.requiereApoyo;

  return (
    <button
      type="button"
      className={`${styles.card} ${isActive ? styles.cardActive : ''}`}
      onClick={() => onSelect(group.id)}
      aria-pressed={isActive}
      aria-label={`Seleccionar grupo ${group.nombre}`}
    >
      <div className={styles.header}>
        <div className={styles.icon}>
          <GraduationCap size={20} weight="bold" color="#fff" />
        </div>
        <div className={styles.titleGroup}>
          <span className={styles.name}>{group.nombre}</span>
          <span className={styles.grado}>{group.grado}</span>
        </div>
      </div>

      <div className={styles.body}>
        <div className={styles.stat}>
          <span className={styles.statLabel}>Promedio</span>
          <span className={styles.statValue}>
            {group.promedio !== null ? group.promedio : 'Sin datos'}
          </span>
        </div>
        <div className={styles.stat}>
          <span className={styles.statLabel}>Bimestre</span>
          <span className={styles.statValue}>{bimestre}</span>
        </div>
        <div className={styles.stat}>
          <span className={styles.statLabel}>Alumnos</span>
          <span className={styles.statValue}>
            <Users size={14} weight="bold" /> {group.alumnos}
          </span>
        </div>
      </div>

      <div className={styles.progress}>
        <div className={styles.progressHeader}>
          <span className={styles.progressLabel}>Avance del curso</span>
          <span className={styles.progressPercent}>{courseProgress}%</span>
        </div>
        <div className={styles.progressBar}>
          <div
            className={styles.progressFill}
            style={{ width: `${courseProgress}%` }}
          />
        </div>
      </div>

      {totalSemaforo > 0 && (
        <div className={styles.semaforo}>
          <span className={`${styles.semaforoDot} ${styles.verde}`}>
            {group.destacado}
          </span>
          <span className={`${styles.semaforoDot} ${styles.amarillo}`}>
            {group.enDesarrollo}
          </span>
          <span className={`${styles.semaforoDot} ${styles.rojo}`}>
            {group.requiereApoyo}
          </span>
        </div>
      )}
    </button>
  );
}

GroupCard.propTypes = {
  group: PropTypes.shape({
    id: PropTypes.string.isRequired,
    nombre: PropTypes.string.isRequired,
    grado: PropTypes.string.isRequired,
    alumnos: PropTypes.number.isRequired,
    promedio: PropTypes.number,
    destacado: PropTypes.number.isRequired,
    enDesarrollo: PropTypes.number.isRequired,
    requiereApoyo: PropTypes.number.isRequired,
  }).isRequired,
  bimestre: PropTypes.number.isRequired,
  courseProgress: PropTypes.number.isRequired,
  isActive: PropTypes.bool.isRequired,
  onSelect: PropTypes.func.isRequired,
};
