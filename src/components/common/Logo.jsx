import PropTypes from 'prop-types';
import styles from './Logo.module.css';

/**
 * Logo Tracky360 con birrete académico.
 * Composición: anillo de progreso + check + birrete superpuesto arriba-derecha.
 * @param {{ size?: 'small'|'medium', showText?: boolean }} props
 */
export default function Logo({ size = 'medium', showText = true }) {
  const iconSize = size === 'small' ? 28 : 34;

  return (
    <div className={styles.logo}>
      <div
        className={`${styles.icon} ${size === 'small' ? styles.iconSmall : ''}`}
        aria-hidden="true"
      >
        <svg
          width={iconSize * 0.82}
          height={iconSize * 0.82}
          viewBox="0 0 28 28"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
        >
          {/* Circular progress ring */}
          <circle cx="14" cy="16" r="10" stroke="#ffffff" strokeWidth="1.8" strokeOpacity="0.3" fill="none" />
          <path
            d="M14 6 A10 10 0 0 1 24 16"
            stroke="#F5A623"
            strokeWidth="2.4"
            strokeLinecap="round"
            fill="none"
          />
          {/* Check mark */}
          <path
            d="M9.5 16.5 L12.5 19.5 L19 13"
            stroke="#ffffff"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            fill="none"
          />
          {/* Birrete (graduation cap) — positioned top-right */}
          {/* Base del birrete (rombo/diamante) */}
          <polygon
            points="14,1 22,4.5 14,8 6,4.5"
            fill="#F5A623"
            stroke="#ffffff"
            strokeWidth="0.5"
          />
          {/* Borla (tassel line) */}
          <line x1="22" y1="4.5" x2="23.5" y2="7.5" stroke="#F5A623" strokeWidth="1.2" strokeLinecap="round" />
          <circle cx="23.5" cy="8" r="0.8" fill="#F5A623" />
        </svg>
      </div>
      {showText && (
        <span className={`${styles.text} ${size === 'small' ? styles.textSmall : ''}`}>
          Tracky<span className={styles.accent}>360</span>
        </span>
      )}
    </div>
  );
}

Logo.propTypes = {
  size: PropTypes.oneOf(['small', 'medium']),
  showText: PropTypes.bool,
};
