import PropTypes from 'prop-types';
import styles from './StickerHistory.module.css';

/**
 * Historial de stickers de los últimos 30 días para un estudiante.
 * Muestra una tabla con fechas, stickers positivos y negativos por día.
 * Props: historial (array de {fecha, positivos, negativos})
 */
export default function StickerHistory({ historial }) {
  if (!historial || historial.length === 0) {
    return (
      <div className={styles.empty}>
        <p className={styles.emptyText}>No hay registros de conducta en los últimos 30 días.</p>
      </div>
    );
  }

  return (
    <div className={styles.container}>
      <h3 className={styles.titulo}>Historial de conducta (30 días)</h3>
      <div className={styles.tableWrapper}>
        <table className={styles.table}>
          <thead>
            <tr>
              <th className={styles.th}>Fecha</th>
              <th className={styles.th}>Positivos</th>
              <th className={styles.th}>Negativos</th>
              <th className={styles.th}>Total</th>
            </tr>
          </thead>
          <tbody>
            {historial.map((dia) => (
              <tr key={dia.fecha} className={styles.tr}>
                <td className={styles.td}>{formatearFecha(dia.fecha)}</td>
                <td className={`${styles.td} ${styles.positivo}`}>+{dia.positivos}</td>
                <td className={`${styles.td} ${styles.negativo}`}>-{dia.negativos}</td>
                <td className={styles.td}>{dia.positivos + dia.negativos}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

/**
 * Formatea una fecha YYYY-MM-DD a formato legible en español.
 */
function formatearFecha(fechaStr) {
  const [year, month, day] = fechaStr.split('-');
  return `${day}/${month}/${year}`;
}

StickerHistory.propTypes = {
  historial: PropTypes.arrayOf(
    PropTypes.shape({
      fecha: PropTypes.string.isRequired,
      positivos: PropTypes.number.isRequired,
      negativos: PropTypes.number.isRequired,
    })
  ).isRequired,
};
