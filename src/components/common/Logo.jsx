import PropTypes from 'prop-types';
import styles from './Logo.module.css';

/**
 * Logo AVANCE360 reutilizable.
 * @param {{ size?: 'small'|'medium', showText?: boolean }} props
 */
export default function Logo({ size = 'medium', showText = true }) {
  const iconSize = size === 'small' ? 28 : 32;
  const barScale = size === 'small' ? 0.85 : 1;

  return (
    <div className={styles.logo}>
      <div
        className={`${styles.icon} ${size === 'small' ? styles.iconSmall : ''}`}
        aria-hidden="true"
      >
        <svg width={iconSize * 0.6} height={iconSize * 0.6} viewBox="0 0 20 20" fill="none">
          <rect x="2" y="4" width="4" height="12" rx="1" fill="#DC2626" />
          <rect x="8" y="2" width="4" height="16" rx="1" fill="#16A34A" />
          <rect x="14" y="6" width="4" height="10" rx="1" fill="#F5A623" />
        </svg>
      </div>
      {showText && (
        <span className={`${styles.text} ${size === 'small' ? styles.textSmall : ''}`}>
          AVANCE<span className={styles.accent}>360</span>
        </span>
      )}
    </div>
  );
}

Logo.propTypes = {
  size: PropTypes.oneOf(['small', 'medium']),
  showText: PropTypes.bool,
};
