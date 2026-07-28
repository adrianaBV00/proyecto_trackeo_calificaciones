import { useState, useId } from 'react';
import PropTypes from 'prop-types';
import { CaretDown } from '@phosphor-icons/react';
import styles from './CollapsibleSection.module.css';

/**
 * Sección colapsable reutilizable con animación y accesibilidad.
 * Gestiona su propio estado de expandido/colapsado.
 *
 * @param {{ title: string, icon: React.ReactNode, children: React.ReactNode, defaultExpanded?: boolean }} props
 */
export default function CollapsibleSection({
  title,
  icon,
  children,
  defaultExpanded = false,
}) {
  const [expanded, setExpanded] = useState(defaultExpanded);
  const id = useId();
  const headingId = `${id}-heading`;
  const regionId = `${id}-region`;

  const handleToggle = () => {
    setExpanded((prev) => !prev);
  };

  return (
    <div className={styles.section}>
      <button
        id={headingId}
        type="button"
        className={styles.header}
        onClick={handleToggle}
        aria-expanded={expanded}
        aria-controls={regionId}
      >
        <span className={styles.headerContent}>
          {icon && <span className={styles.icon}>{icon}</span>}
          <span className={styles.title}>{title}</span>
        </span>
        <span
          className={`${styles.caret} ${expanded ? styles.caretExpanded : ''}`}
        >
          <CaretDown size={20} weight="bold" />
        </span>
      </button>

      <div
        id={regionId}
        role="region"
        aria-labelledby={headingId}
        className={`${styles.content} ${expanded ? styles.contentExpanded : ''}`}
      >
        <div className={styles.contentInner}>{children}</div>
      </div>
    </div>
  );
}

CollapsibleSection.propTypes = {
  /** Título visible en el encabezado de la sección */
  title: PropTypes.string.isRequired,
  /** Ícono que se muestra junto al título */
  icon: PropTypes.node,
  /** Contenido que se muestra al expandir */
  children: PropTypes.node.isRequired,
  /** Estado inicial: colapsado (false) o expandido (true) */
  defaultExpanded: PropTypes.bool,
};
