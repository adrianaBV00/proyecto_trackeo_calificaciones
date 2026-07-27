import PropTypes from 'prop-types';
import { getAccessibilityIndicator } from '../../services/calificacionesSpreadsheetService';

/**
 * Icono sutil de accesibilidad para daltonismo en celdas de calificación.
 * Muestra un indicador visual (✓, —, ▼) según el color de la celda.
 * Para color neutro no renderiza nada.
 *
 * @param {{ color: string }} props
 */
export default function CellAccessibilityIcon({ color }) {
  if (color === 'neutro') {
    return null;
  }

  const { icon } = getAccessibilityIndicator(color);

  if (!icon) {
    return null;
  }

  return (
    <span
      aria-hidden="true"
      className="cell-accessibility-icon"
      style={{
        fontSize: '10px',
        opacity: 0.6,
        display: 'inline',
        marginLeft: '2px',
      }}
    >
      {icon}
    </span>
  );
}

CellAccessibilityIcon.propTypes = {
  color: PropTypes.oneOf(['verde', 'amarillo', 'rojo', 'neutro']).isRequired,
};
