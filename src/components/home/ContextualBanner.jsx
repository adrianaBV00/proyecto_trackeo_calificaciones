import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import PropTypes from 'prop-types';
import {
  CalendarCheck,
  PencilSimple,
  Smiley,
  Warning,
  CalendarBlank,
  ChartBar,
  Bell,
  X,
} from '@phosphor-icons/react';
import styles from './ContextualBanner.module.css';

const ICON_MAP = {
  CalendarCheck,
  PencilSimple,
  Smiley,
  Warning,
  CalendarBlank,
  ChartBar,
  Bell,
};

/**
 * Banner contextual que sugiere acciones relevantes según el momento del día.
 * Se muestra en la parte superior del HomeScreen.
 */
export default function ContextualBanner({ suggestions }) {
  const navigate = useNavigate();
  const [dismissed, setDismissed] = useState(() => {
    const stored = localStorage.getItem('contextual_banner_dismissed');
    if (!stored) return false;
    // Se reinicia cada día
    return stored === new Date().toISOString().split('T')[0];
  });

  if (dismissed || !suggestions || suggestions.length === 0) return null;

  function handleDismiss() {
    localStorage.setItem('contextual_banner_dismissed', new Date().toISOString().split('T')[0]);
    setDismissed(true);
  }

  return (
    <div className={styles.banner} role="region" aria-label="Sugerencias rápidas">
      <div className={styles.header}>
        <span className={styles.title}>¿Qué necesitas ahora?</span>
        <button
          className={styles.dismissBtn}
          onClick={handleDismiss}
          aria-label="Ocultar sugerencias"
          type="button"
        >
          <X size={16} weight="bold" />
        </button>
      </div>
      <div className={styles.actions}>
        {suggestions.map((s) => {
          const Icon = ICON_MAP[s.icon] || CalendarCheck;
          return (
            <button
              key={s.id}
              className={styles.actionBtn}
              onClick={() => navigate(s.path)}
              type="button"
            >
              <Icon size={20} weight="bold" />
              <span>{s.label}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

ContextualBanner.propTypes = {
  suggestions: PropTypes.arrayOf(
    PropTypes.shape({
      id: PropTypes.string.isRequired,
      label: PropTypes.string.isRequired,
      path: PropTypes.string.isRequired,
      icon: PropTypes.string,
    })
  ).isRequired,
};
