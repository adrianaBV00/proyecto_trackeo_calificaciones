import { useMemo } from 'react';
import PropTypes from 'prop-types';
import { Clock } from '@phosphor-icons/react';
import styles from './ChecklistHistory.module.css';

/**
 * Historial de aplicaciones de una lista de cotejo.
 * Muestra tabla con fechas y porcentajes de cumplimiento.
 * Porcentajes con código de color: verde ≥80%, amarillo ≥50%, rojo <50%.
 */
export default function ChecklistHistory({ historial }) {
  const formatFecha = (fecha) => {
    if (!fecha) return '';
    const date = new Date(fecha);
    return date.toLocaleDateString('es-MX', {
      day: '2-digit',
      month: 'short',
    });
  };

  const getColorClass = (porcentaje) => {
    if (porcentaje >= 80) return styles.porcentajeAlto;
    if (porcentaje >= 50) return styles.porcentajeMedio;
    return styles.porcentajeBajo;
  };

  const promedioGeneral = useMemo(() => {
    if (!historial || historial.length === 0) return 0;
    const suma = historial.reduce((acc, h) => acc + h.porcentaje, 0);
    return Math.round(suma / historial.length);
  }, [historial]);

  if (!historial || historial.length === 0) {
    return (
      <div className={styles.emptyState}>
        <Clock size={32} weight="regular" className={styles.emptyIcon} />
        <p className={styles.emptyText}>
          No hay historial de aplicaciones todavía.
        </p>
      </div>
    );
  }

  return (
    <div className={styles.container}>
      <div className={styles.header}>
        <Clock size={20} weight="regular" className={styles.headerIcon} />
        <h4 className={styles.title}>Historial de aplicaciones</h4>
        <span className={`${styles.promedio} ${getColorClass(promedioGeneral)}`}>
          Promedio: {promedioGeneral}%
        </span>
      </div>

      <div className={styles.tableWrapper}>
        <table className={styles.table} aria-label="Historial de lista de cotejo">
          <thead>
            <tr>
              <th className={styles.headerCell}>Fecha</th>
              <th className={styles.headerCell}>Cumplimiento</th>
              <th className={styles.headerCell}>Estudiantes</th>
            </tr>
          </thead>
          <tbody>
            {historial.map((registro, index) => (
              <tr key={index} className={styles.row}>
                <td className={styles.cell}>
                  <span className={styles.fecha}>
                    {formatFecha(registro.fecha)}
                  </span>
                </td>
                <td className={styles.cell}>
                  <span className={`${styles.porcentaje} ${getColorClass(registro.porcentaje)}`}>
                    {registro.porcentaje}%
                  </span>
                </td>
                <td className={styles.cell}>
                  <span className={styles.totalEstudiantes}>
                    {registro.totalEstudiantes}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

ChecklistHistory.propTypes = {
  historial: PropTypes.arrayOf(
    PropTypes.shape({
      fecha: PropTypes.string.isRequired,
      porcentaje: PropTypes.number.isRequired,
      totalEstudiantes: PropTypes.number.isRequired,
    })
  ).isRequired,
};
