import PropTypes from 'prop-types';
import { CalendarPlus } from '@phosphor-icons/react';
import { generarPresetSEP } from '../../services/cicloEscolarService';
import styles from './PresetSEPButton.module.css';

/**
 * Botón "Usar distribución SEP oficial" para pre-llenar fechas de trimestres.
 * Al hacer clic, genera el preset SEP con la fecha actual y pasa el resultado al callback.
 *
 * Validates: Requirements 10.1, 10.2
 *
 * @param {Object} props
 * @param {Function} props.onApplyPreset - Callback con {cicloAnioInicio, tipoDivision, periodos[]}
 */
export default function PresetSEPButton({ onApplyPreset }) {
  const handleClick = () => {
    const now = new Date();
    const currentMonth = now.getMonth() + 1; // 1-12
    const currentYear = now.getFullYear();
    const result = generarPresetSEP(currentMonth, currentYear);
    onApplyPreset(result);
  };

  return (
    <button
      type="button"
      className={styles.presetButton}
      onClick={handleClick}
      aria-label="Usar distribución SEP oficial para pre-llenar fechas de trimestres"
    >
      <CalendarPlus size={20} weight="regular" />
      <span>Usar distribución SEP oficial</span>
    </button>
  );
}

PresetSEPButton.propTypes = {
  onApplyPreset: PropTypes.func.isRequired,
};
