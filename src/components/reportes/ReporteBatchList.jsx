import { useState } from 'react';
import PropTypes from 'prop-types';
import { FilePdf, Student } from '@phosphor-icons/react';
import styles from './ReporteBatchList.module.css';

/**
 * Lista de estudiantes con checkboxes para generación de reportes en lote.
 * Permite seleccionar todos/ninguno y muestra progreso de generación.
 *
 * @param {Array} estudiantes - Array de objetos { id, nombreCompleto, numeroDeLista }
 * @param {Function} onGenerar - Callback con array de IDs seleccionados
 * @param {boolean} loading - Si se están generando los reportes
 * @param {number} [progreso] - Progreso de generación (0-100)
 */
export default function ReporteBatchList({
  estudiantes,
  onGenerar,
  loading,
  progreso,
}) {
  const [seleccionados, setSeleccionados] = useState([]);

  function handleToggle(id) {
    setSeleccionados((prev) =>
      prev.includes(id) ? prev.filter((s) => s !== id) : [...prev, id]
    );
  }

  function handleSeleccionarTodos() {
    setSeleccionados(estudiantes.map((e) => e.id));
  }

  function handleDeseleccionarTodos() {
    setSeleccionados([]);
  }

  function handleGenerar() {
    if (seleccionados.length > 0 && onGenerar) {
      onGenerar(seleccionados);
    }
  }

  if (!estudiantes || estudiantes.length === 0) {
    return (
      <div className={styles.container}>
        <p className={styles.emptyMessage}>
          No hay estudiantes disponibles para generar reportes.
        </p>
      </div>
    );
  }

  return (
    <div className={styles.container}>
      {/* Header */}
      <div className={styles.header}>
        <div className={styles.headerInfo}>
          <FilePdf size={20} weight="regular" />
          <h3 className={styles.headerTitle}>Generación en Lote</h3>
        </div>
        <span className={styles.selectionCount}>
          {seleccionados.length} de {estudiantes.length} seleccionados
        </span>
      </div>

      {/* Botones de selección */}
      <div className={styles.actions}>
        <button
          type="button"
          className={styles.actionBtn}
          onClick={handleSeleccionarTodos}
          disabled={loading}
        >
          Seleccionar todos
        </button>
        <button
          type="button"
          className={styles.actionBtn}
          onClick={handleDeseleccionarTodos}
          disabled={loading}
        >
          Deseleccionar todos
        </button>
      </div>

      {/* Lista de estudiantes */}
      <ul className={styles.list}>
        {estudiantes.map((estudiante) => (
          <li key={estudiante.id} className={styles.listItem}>
            <label className={styles.label}>
              <input
                type="checkbox"
                className={styles.checkbox}
                checked={seleccionados.includes(estudiante.id)}
                onChange={() => handleToggle(estudiante.id)}
                disabled={loading}
              />
              <span className={styles.studentIcon}>
                <Student size={16} weight="regular" />
              </span>
              <span className={styles.studentName}>
                {estudiante.numeroDeLista
                  ? `${estudiante.numeroDeLista}. `
                  : ''}
                {estudiante.nombreCompleto}
              </span>
            </label>
          </li>
        ))}
      </ul>

      {/* Progreso de generación */}
      {loading && (
        <div className={styles.progressSection}>
          <p className={styles.progressLabel}>Generando reportes...</p>
          <div className={styles.progressBar}>
            <div
              className={styles.progressFill}
              style={{ width: `${progreso || 0}%` }}
            />
          </div>
          <span className={styles.progressPercent}>{progreso || 0}%</span>
        </div>
      )}

      {/* Botón generar */}
      <button
        type="button"
        className={styles.generateBtn}
        onClick={handleGenerar}
        disabled={loading || seleccionados.length === 0}
      >
        <FilePdf size={20} weight="regular" />
        {loading
          ? 'Generando...'
          : `Generar reportes (${seleccionados.length})`}
      </button>
    </div>
  );
}

ReporteBatchList.propTypes = {
  estudiantes: PropTypes.arrayOf(
    PropTypes.shape({
      id: PropTypes.string.isRequired,
      nombreCompleto: PropTypes.string.isRequired,
      numeroDeLista: PropTypes.number,
    })
  ).isRequired,
  onGenerar: PropTypes.func.isRequired,
  loading: PropTypes.bool,
  progreso: PropTypes.number,
};
