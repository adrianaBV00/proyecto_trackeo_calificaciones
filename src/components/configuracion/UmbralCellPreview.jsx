import PropTypes from 'prop-types';
import { getColorForValue } from '../../services/calificacionesSpreadsheetService';
import styles from './UmbralCellPreview.module.css';

const SAMPLE_VALUES = [2, 5, 6, 8, 10];

/**
 * Mini-preview de 5 celdas simuladas que muestra cómo se verán las calificaciones
 * en el spreadsheet con los umbrales configurados.
 * Se usa dentro de SeccionUmbral para dar feedback visual en tiempo real.
 *
 * Validates: Requirements 6.1, 6.2, 6.3, 6.4
 */
export default function UmbralCellPreview({ umbralVerde, umbralAmarillo }) {
  const isValid =
    typeof umbralVerde === 'number' &&
    typeof umbralAmarillo === 'number' &&
    !isNaN(umbralVerde) &&
    !isNaN(umbralAmarillo) &&
    umbralVerde > umbralAmarillo;

  return (
    <div className={styles.container} aria-label="Vista previa de celdas con umbrales">
      {SAMPLE_VALUES.map((value) => {
        const color = isValid
          ? getColorForValue(value, { verde: umbralVerde, amarillo: umbralAmarillo })
          : 'neutro';

        return (
          <div
            key={value}
            className={`${styles.cell} ${styles[color]}`}
            aria-label={`Calificación ${value}, ${color}`}
          >
            {value}
          </div>
        );
      })}
    </div>
  );
}

UmbralCellPreview.propTypes = {
  umbralVerde: PropTypes.number.isRequired,
  umbralAmarillo: PropTypes.number.isRequired,
};
