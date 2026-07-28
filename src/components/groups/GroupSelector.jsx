import PropTypes from 'prop-types';
import { CaretDown } from '@phosphor-icons/react';
import styles from './GroupSelector.module.css';

/**
 * Selector desplegable para elegir el grupo activo.
 * Muestra nombre y grado del grupo seleccionado.
 */
export default function GroupSelector({
  groups,
  selectedGroupId,
  onChange,
  disabled = false,
  className = '',
}) {
  return (
    <div className={`${styles.wrapper} ${className}`}>
      <label className={styles.label} htmlFor="group-selector">
        Grupo activo
      </label>
      <div className={styles.selectContainer}>
        <select
          id="group-selector"
          className={styles.select}
          value={selectedGroupId || ''}
          onChange={(e) => onChange(e.target.value)}
          disabled={disabled}
          aria-label="Seleccionar grupo activo"
        >
          <option value="">Seleccionar grupo</option>
          {groups.map((group) => (
            <option key={group.id} value={group.id}>
              {group.nombre} — {group.grado}
            </option>
          ))}
        </select>
        <CaretDown
          size={18}
          weight="bold"
          className={styles.icon}
          aria-hidden="true"
        />
      </div>
    </div>
  );
}

GroupSelector.propTypes = {
  groups: PropTypes.arrayOf(
    PropTypes.shape({
      id: PropTypes.string.isRequired,
      nombre: PropTypes.string.isRequired,
      grado: PropTypes.string.isRequired,
    })
  ).isRequired,
  selectedGroupId: PropTypes.string,
  onChange: PropTypes.func.isRequired,
  disabled: PropTypes.bool,
  className: PropTypes.string,
};
