import { useState } from 'react';
import PropTypes from 'prop-types';
import styles from './StickerButton.module.css';

/**
 * Botón de sticker con animación de pulso al hacer clic.
 * Área táctil mínima de 44×44px para accesibilidad.
 * Props: icon (componente Phosphor), label, esPositivo, onClick, disabled
 */
export default function StickerButton({ icon: Icon, label, esPositivo, onClick, disabled = false }) {
  const [animating, setAnimating] = useState(false);

  const handleClick = () => {
    if (disabled) return;
    setAnimating(true);
    onClick();
    setTimeout(() => setAnimating(false), 300);
  };

  const tipoClass = esPositivo ? styles.positivo : styles.negativo;
  const animClass = animating ? styles.pulse : '';

  return (
    <button
      type="button"
      className={`${styles.button} ${tipoClass} ${animClass}`}
      onClick={handleClick}
      disabled={disabled}
      aria-label={label}
      title={label}
    >
      <Icon size={20} weight="regular" aria-hidden="true" />
      <span className={styles.label}>{label}</span>
    </button>
  );
}

StickerButton.propTypes = {
  icon: PropTypes.elementType.isRequired,
  label: PropTypes.string.isRequired,
  esPositivo: PropTypes.bool.isRequired,
  onClick: PropTypes.func.isRequired,
  disabled: PropTypes.bool,
};
