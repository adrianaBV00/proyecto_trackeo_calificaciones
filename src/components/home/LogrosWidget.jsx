import PropTypes from 'prop-types';
import { Trophy } from '@phosphor-icons/react';
import styles from './LogrosWidget.module.css';

/**
 * Widget discreto de logros y rachas para el Home.
 * Muestra la racha actual y los logros obtenidos/pendientes.
 * No genera notificaciones push — solo visual.
 *
 * @param {{ logros: Array, rachaActual: number, visible: boolean }} props
 */
export default function LogrosWidget({ logros, rachaActual, visible }) {
  if (!visible || !logros || logros.length === 0) return null;

  const logrosCompletados = logros.filter(l => l.completado);
  const logrosRecientes = logrosCompletados.slice(-3);

  return (
    <section className={styles.widget} aria-label="Logros y rachas">
      <div className={styles.header}>
        <Trophy size={18} weight="regular" className={styles.icon} />
        <h3 className={styles.title}>Mis logros</h3>
        {rachaActual > 0 && (
          <span className={styles.rachaBadge} aria-label={`Racha actual: ${rachaActual} días`}>
            🔥 {rachaActual} días
          </span>
        )}
      </div>

      <div className={styles.logrosGrid}>
        {logros.map((logro) => (
          <div
            key={logro.id}
            className={`${styles.logroItem} ${logro.completado ? styles.completado : styles.pendiente}`}
            title={logro.completado ? `${logro.nombre} — Obtenido el ${logro.fecha}` : logro.descripcion}
            aria-label={`${logro.nombre}: ${logro.completado ? 'completado' : 'pendiente'}`}
          >
            <span className={styles.logroIcono}>{logro.icono}</span>
            <span className={styles.logroNombre}>{logro.nombre}</span>
          </div>
        ))}
      </div>

      {logrosRecientes.length > 0 && (
        <p className={styles.resumen}>
          {logrosCompletados.length} de {logros.length} logros obtenidos
        </p>
      )}
    </section>
  );
}

LogrosWidget.propTypes = {
  logros: PropTypes.arrayOf(PropTypes.shape({
    id: PropTypes.string.isRequired,
    nombre: PropTypes.string.isRequired,
    descripcion: PropTypes.string,
    icono: PropTypes.string,
    completado: PropTypes.bool,
    fecha: PropTypes.string,
  })).isRequired,
  rachaActual: PropTypes.number,
  visible: PropTypes.bool,
};

LogrosWidget.defaultProps = {
  rachaActual: 0,
  visible: true,
};
