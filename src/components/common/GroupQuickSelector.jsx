import { useState, useRef, useEffect } from 'react';
import PropTypes from 'prop-types';
import { useLiveQuery } from 'dexie-react-hooks';
import { CaretDown, UsersThree } from '@phosphor-icons/react';
import { db } from '../../data/db.js';
import { useAppContext } from '../../context/AppContext.jsx';
import styles from './GroupQuickSelector.module.css';

/**
 * Selector rápido de grupo activo para el header.
 * Muestra el grupo actual y permite cambiar con un dropdown.
 */
export default function GroupQuickSelector({ compact = false }) {
  const { activeGroupId, setActiveGroupId } = useAppContext();
  const [open, setOpen] = useState(false);
  const ref = useRef(null);

  const grupos = useLiveQuery(async () => {
    try {
      return await db.grupos.toArray();
    } catch {
      return [];
    }
  }, []) ?? [];

  const activeGroup = grupos.find(g => g.id === activeGroupId);
  const label = activeGroup
    ? `${activeGroup.grado} ${activeGroup.nombre}`
    : 'Sin grupo';

  // Close on outside click
  useEffect(() => {
    function handleClick(e) {
      if (ref.current && !ref.current.contains(e.target)) {
        setOpen(false);
      }
    }
    if (open) {
      document.addEventListener('mousedown', handleClick);
      return () => document.removeEventListener('mousedown', handleClick);
    }
  }, [open]);

  function handleSelect(groupId) {
    setActiveGroupId(groupId);
    setOpen(false);
  }

  return (
    <div className={styles.container} ref={ref}>
      <button
        className={`${styles.trigger} ${compact ? styles.triggerCompact : ''}`}
        onClick={() => setOpen(!open)}
        type="button"
        aria-expanded={open}
        aria-haspopup="listbox"
        aria-label={`Grupo activo: ${label}. Cambiar grupo.`}
      >
        {!compact && <UsersThree size={16} weight="regular" />}
        <span className={styles.triggerLabel}>{label}</span>
        <CaretDown size={14} weight="bold" className={`${styles.chevron} ${open ? styles.chevronOpen : ''}`} />
      </button>

      {open && (
        <div className={styles.dropdown} role="listbox" aria-label="Seleccionar grupo">
          {grupos.length === 0 ? (
            <p className={styles.empty}>No hay grupos configurados</p>
          ) : (
            grupos.map((grupo) => (
              <button
                key={grupo.id}
                className={`${styles.option} ${grupo.id === activeGroupId ? styles.optionActive : ''}`}
                onClick={() => handleSelect(grupo.id)}
                type="button"
                role="option"
                aria-selected={grupo.id === activeGroupId}
              >
                <span className={styles.optionGrado}>{grupo.grado}</span>
                <span className={styles.optionNombre}>{grupo.nombre}</span>
              </button>
            ))
          )}
        </div>
      )}
    </div>
  );
}

GroupQuickSelector.propTypes = {
  compact: PropTypes.bool,
};
