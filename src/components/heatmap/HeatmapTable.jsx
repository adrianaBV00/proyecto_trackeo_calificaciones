import PropTypes from 'prop-types';
import HeatmapCell from './HeatmapCell.jsx';
import styles from './HeatmapTable.module.css';

/**
 * Tabla matricial del mapa de calor.
 * Muestra alumnos como filas y conceptos como columnas con scroll horizontal.
 * Primera columna y cabecera son sticky.
 */
export default function HeatmapTable({ alumnos, conceptos, matriz, selectedAlumnoId, onSelectAlumno }) {
  const sinDatos = !alumnos || alumnos.length === 0 || !conceptos || conceptos.length === 0;

  if (sinDatos) {
    return (
      <div className={styles.emptyState} role="status">
        <p className={styles.emptyText}>
          No hay datos disponibles para esta combinación
        </p>
      </div>
    );
  }

  return (
    <div className={styles.wrapper}>
      <div className={styles.scrollContainer} role="region" aria-label="Tabla de mapa de calor">
        <table className={styles.table}>
          <thead>
            <tr>
              {/* Celda de esquina superior izquierda */}
              <th className={`${styles.th} ${styles.cornerCell}`} scope="col">
                <span className={styles.cornerLabel}>Alumno</span>
              </th>
              {conceptos.map((concepto) => (
                <th
                  key={concepto.id}
                  className={styles.th}
                  scope="col"
                  title={concepto.nombre}
                >
                  <span className={styles.conceptoLabel}>{concepto.nombre}</span>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {alumnos.map((alumno, alumnoIndex) => {
              const isSelected = alumno.id === selectedAlumnoId;
              return (
                <tr
                  key={alumno.id}
                  className={`${styles.row} ${isSelected ? styles.rowSelected : ''}`}
                  onClick={() => onSelectAlumno(alumno.id)}
                  aria-selected={isSelected}
                  role="row"
                >
                  {/* Columna fija: nombre del alumno */}
                  <td className={`${styles.td} ${styles.alumnoCell}`}>
                    <span className={styles.alumnoNombre} title={alumno.nombre}>
                      {alumno.nombre}
                    </span>
                  </td>
                  {/* Celdas de calificaciones */}
                  {conceptos.map((concepto, conceptoIndex) => {
                    const celda = matriz[alumnoIndex]?.[conceptoIndex] ?? { valor: null, color: 'neutro' };
                    return (
                      <td key={concepto.id} className={styles.td}>
                        <HeatmapCell
                          valor={celda.valor}
                          color={celda.color}
                          isSelected={isSelected}
                          onClick={() => onSelectAlumno(alumno.id)}
                        />
                      </td>
                    );
                  })}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}

HeatmapTable.propTypes = {
  alumnos: PropTypes.arrayOf(
    PropTypes.shape({
      id: PropTypes.string.isRequired,
      nombre: PropTypes.string.isRequired,
    })
  ).isRequired,
  conceptos: PropTypes.arrayOf(
    PropTypes.shape({
      id: PropTypes.string.isRequired,
      nombre: PropTypes.string.isRequired,
    })
  ).isRequired,
  matriz: PropTypes.arrayOf(
    PropTypes.arrayOf(
      PropTypes.shape({
        valor: PropTypes.number,
        color: PropTypes.oneOf(['verde', 'amarillo', 'rojo', 'gris', 'neutro']).isRequired,
      })
    )
  ).isRequired,
  selectedAlumnoId: PropTypes.string,
  onSelectAlumno: PropTypes.func.isRequired,
};

HeatmapTable.defaultProps = {
  selectedAlumnoId: null,
};
