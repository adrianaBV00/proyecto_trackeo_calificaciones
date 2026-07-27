import PropTypes from 'prop-types';
import { ListChecks } from '@phosphor-icons/react';
import styles from './RubricaViewer.module.css';

/**
 * Vista de una rúbrica con sus criterios y descriptores por nivel de desempeño.
 * Muestra una tabla/grid con los 4 niveles de la SEP por cada criterio.
 */
export default function RubricaViewer({ rubrica }) {
  if (!rubrica || !rubrica.criterios || rubrica.criterios.length === 0) {
    return (
      <div className={styles.emptyState}>
        <ListChecks size={32} weight="regular" aria-hidden="true" />
        <p className={styles.emptyText}>No hay criterios para mostrar.</p>
      </div>
    );
  }

  const niveles = [
    { key: 'descriptorNivel4', label: 'IV Destacado', className: styles.nivel4 },
    { key: 'descriptorNivel3', label: 'III Satisfactorio', className: styles.nivel3 },
    { key: 'descriptorNivel2', label: 'II En desarrollo', className: styles.nivel2 },
    { key: 'descriptorNivel1', label: 'I Requiere apoyo', className: styles.nivel1 },
  ];

  return (
    <div className={styles.container}>
      <div className={styles.header}>
        <ListChecks size={22} weight="regular" aria-hidden="true" />
        <h3 className={styles.titulo}>{rubrica.nombre}</h3>
      </div>

      {rubrica.grado && rubrica.asignatura && (
        <p className={styles.subtitulo}>
          {rubrica.grado} — {rubrica.asignatura}
        </p>
      )}

      <div className={styles.grid} role="table" aria-label={`Rúbrica: ${rubrica.nombre}`}>
        {/* Encabezado de niveles */}
        <div className={styles.headerRow} role="row">
          <div className={`${styles.headerCell} ${styles.criterioHeader}`} role="columnheader">
            Criterio
          </div>
          {niveles.map((nivel) => (
            <div
              key={nivel.key}
              className={`${styles.headerCell} ${nivel.className}`}
              role="columnheader"
            >
              {nivel.label}
            </div>
          ))}
        </div>

        {/* Filas de criterios */}
        {rubrica.criterios.map((criterio) => (
          <div key={criterio.id || criterio.nombre} className={styles.criterioRow} role="row">
            <div className={styles.criterioNombre} role="rowheader">
              {criterio.nombre}
            </div>
            {niveles.map((nivel) => (
              <div
                key={nivel.key}
                className={`${styles.descriptorCell} ${nivel.className}`}
                role="cell"
              >
                {criterio[nivel.key] || '—'}
              </div>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}

RubricaViewer.propTypes = {
  rubrica: PropTypes.shape({
    nombre: PropTypes.string.isRequired,
    grado: PropTypes.string,
    asignatura: PropTypes.string,
    criterios: PropTypes.arrayOf(
      PropTypes.shape({
        id: PropTypes.string,
        nombre: PropTypes.string.isRequired,
        descriptorNivel4: PropTypes.string,
        descriptorNivel3: PropTypes.string,
        descriptorNivel2: PropTypes.string,
        descriptorNivel1: PropTypes.string,
      })
    ).isRequired,
  }).isRequired,
};
