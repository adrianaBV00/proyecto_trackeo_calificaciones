import PropTypes from 'prop-types';
import { WarningCircle, CopySimple } from '@phosphor-icons/react';
import styles from './ImportErrors.module.css';

/**
 * Resumen de errores de importación por fila.
 * Muestra errores de validación y resalta duplicados con estilo diferenciado.
 */
export default function ImportErrors({ errores, duplicados }) {
  const hasErrors = errores.length > 0;
  const hasDuplicados = duplicados.length > 0;

  if (!hasErrors && !hasDuplicados) {
    return null;
  }

  const totalProblemas = errores.length + duplicados.length;

  return (
    <div className={styles.container} role="alert" aria-live="polite">
      <div className={styles.header}>
        <WarningCircle size={22} weight="fill" className={styles.headerIcon} />
        <h4 className={styles.title}>
          {totalProblemas} {totalProblemas === 1 ? 'problema encontrado' : 'problemas encontrados'}
        </h4>
      </div>

      {/* Errores de validación */}
      {hasErrors && (
        <div className={styles.section}>
          <h5 className={styles.sectionTitle}>
            Errores de validación ({errores.length})
          </h5>
          <ul className={styles.errorList}>
            {errores.map((error, index) => (
              <li key={`error-${index}`} className={styles.errorItem}>
                <span className={styles.errorFila}>Fila {error.fila}</span>
                <span className={styles.errorCausa}>{error.causa}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* Duplicados */}
      {hasDuplicados && (
        <div className={styles.section}>
          <h5 className={styles.sectionTitleDup}>
            <CopySimple size={16} weight="regular" />
            Duplicados detectados ({duplicados.length})
          </h5>
          <ul className={styles.duplicateList}>
            {duplicados.map((dup, index) => (
              <li key={`dup-${index}`} className={styles.duplicateItem}>
                <span className={styles.errorFila}>Fila {dup.fila}</span>
                <span className={styles.duplicateInfo}>
                  &ldquo;{dup.registro?.nombreCompleto}&rdquo; ya existe en el grupo
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}

      <p className={styles.helpText}>
        Puedes corregir los datos en la vista previa o descartar los registros con errores al importar.
      </p>
    </div>
  );
}

ImportErrors.propTypes = {
  /** Array de errores de validación con { fila, causa } */
  errores: PropTypes.arrayOf(
    PropTypes.shape({
      fila: PropTypes.number.isRequired,
      causa: PropTypes.string.isRequired,
    })
  ),
  /** Array de duplicados con { fila, registro, existente } */
  duplicados: PropTypes.arrayOf(
    PropTypes.shape({
      fila: PropTypes.number.isRequired,
      registro: PropTypes.shape({
        nombreCompleto: PropTypes.string,
      }),
      existente: PropTypes.object,
    })
  ),
};

ImportErrors.defaultProps = {
  errores: [],
  duplicados: [],
};
