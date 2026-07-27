import PropTypes from 'prop-types';
import styles from './Card.module.css';

/**
 * Contenedor tipo tarjeta con sombra, border-radius y padding.
 * Soporta título, header actions, y modo clickable.
 */
export default function Card({
  children,
  title,
  headerAction,
  onClick,
  noPadding = false,
  className = '',
  ...props
}) {
  const classNames = [
    styles.card,
    onClick && styles.clickable,
    noPadding && styles.noPadding,
    className,
  ]
    .filter(Boolean)
    .join(' ');

  const Tag = onClick ? 'button' : 'div';
  const interactiveProps = onClick
    ? { onClick, type: 'button', role: 'button' }
    : {};

  return (
    <Tag className={classNames} {...interactiveProps} {...props}>
      {(title || headerAction) && (
        <div className={styles.header}>
          {title && <h3 className={styles.title}>{title}</h3>}
          {headerAction && <div>{headerAction}</div>}
        </div>
      )}
      {children}
    </Tag>
  );
}

Card.propTypes = {
  children: PropTypes.node.isRequired,
  title: PropTypes.string,
  headerAction: PropTypes.node,
  onClick: PropTypes.func,
  noPadding: PropTypes.bool,
  className: PropTypes.string,
};
