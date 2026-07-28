import PropTypes from 'prop-types';
import { Warning, CheckCircle, Info } from '@phosphor-icons/react';
import styles from './CorrelacionAlertPanel.module.css';

/**
 * Panel de alertas de correlación asistencia-calificaciones.
 * Muestra un mensaje descriptivo según el estado de correlación del grupo.
 *
 * @param {Object} props
 * @param {string} props.mensaje - Mensaje descriptivo de la correlación
 * @param {number|null} props.diferencia - Diferencia de promedios (puntos)
 * @param {boolean} props.hayAlerta - Si hay estudiantes bajo 80% asistencia
 * @param {boolean} props.sinDatos - Si no hay datos de asistencia
 */
export default function CorrelacionAlertPanel({ mensaje, diferencia, hayAlerta, sinDatos }) {
  const getVariant = () => {
    if (sinDatos) return 'sinDatos';
    if (hayAlerta) return 'alerta';
    return 'exito';
  };

  const variant = getVariant();

  const getTitulo = () => {
    if (sinDatos) return 'Sin datos de asistencia';
    if (hayAlerta) return 'Alerta de correlación';
    return 'Correlación positiva';
  };

  const getIcon = () => {
    const iconSize = 20;
    if (sinDatos) {
      return <Info size={iconSize} weight="regular" />;
    }
    if (hayAlerta) {
      return <Warning size={iconSize} weight="regular" />;
    }
    return <CheckCircle size={iconSize} weight="regular" />;
  };

  const getIconClass = () => {
    if (sinDatos) return styles.iconSinDatos;
    if (hayAlerta) return styles.iconAlerta;
    return styles.iconExito;
  };

  const getAriaRole = () => {
    if (sinDatos) return 'status';
    if (hayAlerta) return 'alert';
    return 'status';
  };

  return (
    <div
      className={`${styles.panel} ${styles[variant]}`}
      role={getAriaRole()}
      aria-live="polite"
    >
      <div className={`${styles.iconWrapper} ${getIconClass()}`} aria-hidden="true">
        {getIcon()}
      </div>
      <div className={styles.content}>
        <h4 className={styles.titulo}>{getTitulo()}</h4>
        <p className={styles.mensaje}>
          {mensaje}
          {hayAlerta && diferencia != null && (
            <>
              {' '}
              <span className={styles.diferencia}>({diferencia.toFixed(1)} pts)</span>
            </>
          )}
        </p>
      </div>
    </div>
  );
}

CorrelacionAlertPanel.propTypes = {
  mensaje: PropTypes.string.isRequired,
  diferencia: PropTypes.number,
  hayAlerta: PropTypes.bool.isRequired,
  sinDatos: PropTypes.bool.isRequired,
};

CorrelacionAlertPanel.defaultProps = {
  diferencia: null,
};
