import PropTypes from 'prop-types';
import { Student, CalendarBlank, Books } from '@phosphor-icons/react';
import styles from './ReporteCard.module.css';

/**
 * Tarjeta resumen del reporte con nombre, bimestre, promedio y materias.
 * Validates: Requirements 5.2, 5.3
 *
 * @param {Object} props
 * @param {string} props.nombre - Nombre del alumno o grupo
 * @param {number} props.bimestre - Bimestre seleccionado (1-5)
 * @param {number|null} props.promedio - Promedio general (0-10, un decimal) o null si no hay datos
 * @param {number} props.materiasCount - Número de materias evaluadas
 */
export default function ReporteCard({ nombre, bimestre, promedio, materiasCount }) {
  return (
    <div className={styles.card}>
      <h3 className={styles.nombre}>{nombre}</h3>

      <div className={styles.meta}>
        <span className={styles.metaItem}>
          <span className={styles.metaIcon}>
            <CalendarBlank size={18} weight="regular" />
          </span>
          Bimestre {bimestre}
        </span>
        <span className={styles.metaItem}>
          <span className={styles.metaIcon}>
            <Books size={18} weight="regular" />
          </span>
          {materiasCount} {materiasCount === 1 ? 'materia' : 'materias'}
        </span>
      </div>

      <div className={styles.promedio}>
        {promedio !== null ? (
          <>
            <span className={styles.promedioValor}>{promedio.toFixed(1)}</span>
            <span className={styles.promedioLabel}>promedio general</span>
          </>
        ) : (
          <span className={styles.sinDatos}>Sin datos suficientes</span>
        )}
      </div>
    </div>
  );
}

ReporteCard.propTypes = {
  nombre: PropTypes.string.isRequired,
  bimestre: PropTypes.number.isRequired,
  promedio: PropTypes.number,
  materiasCount: PropTypes.number.isRequired,
};

ReporteCard.defaultProps = {
  promedio: null,
};
