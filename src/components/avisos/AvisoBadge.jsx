import PropTypes from 'prop-types';
import { LIMITS_NUEVOS } from '../../data/constants';
import styles from './AvisoBadge.module.css';

/**
 * Badge numérico que muestra la cantidad de avisos no leídos.
 * Muestra "99+" si el conteo excede MAX_AVISOS_BADGE.
 * No renderiza nada si count es 0.
 */
export default function AvisoBadge({ count }) {
  if (count === 0) return null;

  const display = count > LIMITS_NUEVOS.MAX_AVISOS_BADGE
    ? '99+'
    : String(count);

  return (
    <span className={styles.badge} aria-label={`${count} avisos sin leer`}>
      {display}
    </span>
  );
}

AvisoBadge.propTypes = {
  count: PropTypes.number.isRequired,
};
