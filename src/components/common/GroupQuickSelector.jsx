import { useState, useRef, useEffect, useCallback } from 'react';
import PropTypes from 'prop-types';
import { useLiveQuery } from 'dexie-react-hooks';
import { CaretDown, UsersThree } from '@phosphor-icons/react';
import { db } from '../../data/db.js';
import { useAppContext } from '../../context/AppContext.jsx';
import styles from './GroupQuickSelector.module.css';

/**
 * Selector rápido de grupo activo para el header.
 * Usa position:fixed para el dropdown, evitando problemas de stacking context.
 */
export default function GroupQuickSelector({ compact = false }) {
  const { activeGroupId, setActiveGroupId } = useAppContext();
  const [open, setOpen] = useState(false);
  const [dropdownPos, setDropdownPos] = useState({ top: 0, left: 0 });
  const triggerRef = useRef(null);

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

  // Calculate dropdown position based on trigger element
  const updatePosition = useCallback(() => {
    if (triggerRef.current) {
      const rect = triggerRef.current.getBoundingClientRect();
      const dropdownWidth = 200;
      // Ensure dropdown doesn't overflow right edge
      let left = rect.left;
      if (left + dropdownWidth > window.innerWidth - 16) {
        left = window.innerWidth - dropdownWidth - 16;
      }
      setDropdownPos({
        top: rect.bottom + 8,
        left: Math.max(8, left),
      });
    }
  }, []);

  function handleToggle() {
    if (!open) {
      updatePosition();
    }
    setOpen(!open);
  }

  function handleSelect(groupId) {
    setActiveGroupId(groupId);
    setOpen(false);
  }

  return (
    <div className={styles.container}>
      <button
        ref={triggerRef}
        className={`${styles.trigger} ${compact ? styles.triggerCompact : ''}`}
        onClick={handleToggle}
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
        <>
          <div className={styles.overlay} onClick={() => setOpen(false)} aria-hidden="true" />
          <div
            className={styles.dropdown}
            role="listbox"
            aria-label="Seleccionar grupo"
            style={{ top: `${dropdownPos.top}px`, left: `${dropdownPos.left}px` }}
          >
            <p className={styles.dropdownTitle}>Cambiar grupo</p>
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
        </>
      )}
    </div>
  );
}

GroupQuickSelector.propTypes = {
  compact: PropTypes.bool,
};
