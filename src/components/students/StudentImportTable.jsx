import { useState, useCallback } from 'react';
import PropTypes from 'prop-types';
import { Plus, Trash, CheckCircle, WarningCircle, Upload } from '@phosphor-icons/react';
import { Button } from '../common';
import styles from './StudentImportTable.module.css';

/**
 * Tabla editable para importación de estudiantes (CSV u OCR).
 * Muestra datos extraídos, permite editar/agregar/eliminar filas antes de confirmar.
 * Muestra errores por fila en color Peligro y resumen de importación.
 */
export default function StudentImportTable({
  initialRows = [],
  onConfirm,
  onCancel,
  existingListNumbers = [],
  loading = false,
  importResult = null,
}) {
  const [rows, setRows] = useState(() =>
    initialRows.map((row, index) => ({
      id: `row-${index}-${Date.now()}`,
      nombreCompleto: row.nombreCompleto || '',
      numeroDeLista: row.numeroDeLista != null ? String(row.numeroDeLista) : '',
      error: row.error || null,
      isPartial: row.isPartial || false,
    }))
  );

  const validateRow = useCallback((row, allRows, index) => {
    const errors = [];
    const trimmedName = row.nombreCompleto.trim();

    if (!trimmedName) {
      errors.push('El nombre es requerido');
    } else if (trimmedName.length > 100) {
      errors.push('El nombre no puede exceder 100 caracteres');
    }

    const numLista = Number(row.numeroDeLista);
    if (!row.numeroDeLista && row.numeroDeLista !== '0') {
      errors.push('El número de lista es requerido');
    } else if (!Number.isInteger(numLista) || numLista < 1 || numLista > 50) {
      errors.push('Número de lista debe ser entre 1 y 50');
    } else {
      // Verificar duplicados dentro de la tabla (excluyendo fila actual)
      const duplicateInTable = allRows.some(
        (r, i) => i !== index && Number(r.numeroDeLista) === numLista
      );
      if (duplicateInTable) {
        errors.push(`Número de lista ${numLista} duplicado en la tabla`);
      }

      // Verificar contra estudiantes existentes en el grupo
      if (existingListNumbers.includes(numLista)) {
        errors.push(`Número de lista ${numLista} ya existe en el grupo`);
      }
    }

    return errors.length > 0 ? errors.join('. ') : null;
  }, [existingListNumbers]);

  const handleFieldChange = useCallback((id, field, value) => {
    setRows(prev => prev.map(row =>
      row.id === id ? { ...row, [field]: value, error: null } : row
    ));
  }, []);

  const handleAddRow = useCallback(() => {
    setRows(prev => [
      ...prev,
      {
        id: `row-new-${Date.now()}`,
        nombreCompleto: '',
        numeroDeLista: '',
        error: null,
        isPartial: false,
      },
    ]);
  }, []);

  const handleRemoveRow = useCallback((id) => {
    setRows(prev => prev.filter(row => row.id !== id));
  }, []);

  const handleConfirm = useCallback(() => {
    // Validate all rows
    const validatedRows = rows.map((row, index) => ({
      ...row,
      error: validateRow(row, rows, index),
    }));

    setRows(validatedRows);

    // Separate valid from invalid
    const validRows = validatedRows.filter(r => !r.error);
    const invalidRows = validatedRows.filter(r => r.error);

    if (validRows.length === 0 && rows.length > 0) {
      // All rows have errors - don't confirm
      return;
    }

    onConfirm({
      validRows: validRows.map(r => ({
        nombreCompleto: r.nombreCompleto.trim(),
        numeroDeLista: Number(r.numeroDeLista),
      })),
      errorCount: invalidRows.length,
      totalRows: rows.length,
    });
  }, [rows, validateRow, onConfirm]);

  // Show import summary if result is available
  if (importResult) {
    return (
      <div className={styles.container}>
        <div className={styles.summary}>
          <div className={styles.summaryHeader}>
            <CheckCircle size={32} weight="fill" className={styles.summaryIcon} />
            <h3 className={styles.summaryTitle}>Importación completada</h3>
          </div>
          <div className={styles.summaryStats}>
            <div className={styles.statItem}>
              <span className={styles.statValue}>{importResult.imported}</span>
              <span className={styles.statLabel}>Importados</span>
            </div>
            <div className={styles.statItem}>
              <span className={`${styles.statValue} ${importResult.errors?.length > 0 ? styles.statError : ''}`}>
                {importResult.errors?.length || 0}
              </span>
              <span className={styles.statLabel}>Errores</span>
            </div>
            <div className={styles.statItem}>
              <span className={styles.statValue}>{importResult.total}</span>
              <span className={styles.statLabel}>Total</span>
            </div>
          </div>

          {importResult.errors?.length > 0 && (
            <div className={styles.errorSummary}>
              <h4 className={styles.errorSummaryTitle}>
                <WarningCircle size={18} weight="fill" aria-hidden="true" />
                Errores encontrados
              </h4>
              <ul className={styles.errorList}>
                {importResult.errors.map((err, idx) => (
                  <li key={idx} className={styles.errorItem}>
                    <span className={styles.errorRow}>Fila {err.row}:</span> {err.message}
                  </li>
                ))}
              </ul>
            </div>
          )}

          <div className={styles.summaryActions}>
            <Button variant="primary" onClick={onCancel}>
              Cerrar
            </Button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className={styles.container}>
      <div className={styles.tableHeader}>
        <h3 className={styles.tableTitle}>
          Revisar datos antes de importar ({rows.length} filas)
        </h3>
        <Button variant="secondary" size="small" icon={Plus} onClick={handleAddRow}>
          Agregar fila
        </Button>
      </div>

      <div className={styles.tableWrapper}>
        <table className={styles.table}>
          <thead>
            <tr>
              <th className={styles.thNumber}>#</th>
              <th className={styles.thName}>Nombre completo</th>
              <th className={styles.thListNum}>N° de lista</th>
              <th className={styles.thActions}>Acciones</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row, index) => (
              <tr key={row.id} className={row.error ? styles.rowError : ''}>
                <td className={styles.tdNumber}>{index + 1}</td>
                <td className={styles.tdName}>
                  <input
                    type="text"
                    value={row.nombreCompleto}
                    onChange={(e) => handleFieldChange(row.id, 'nombreCompleto', e.target.value)}
                    placeholder="Nombre del estudiante"
                    className={`${styles.cellInput} ${row.isPartial && !row.nombreCompleto ? styles.cellPartial : ''}`}
                    maxLength={100}
                    aria-label={`Nombre fila ${index + 1}`}
                  />
                </td>
                <td className={styles.tdListNum}>
                  <input
                    type="number"
                    value={row.numeroDeLista}
                    onChange={(e) => handleFieldChange(row.id, 'numeroDeLista', e.target.value)}
                    placeholder="1-50"
                    className={`${styles.cellInput} ${styles.cellInputSmall} ${row.isPartial && !row.numeroDeLista ? styles.cellPartial : ''}`}
                    min={1}
                    max={50}
                    aria-label={`Número de lista fila ${index + 1}`}
                  />
                </td>
                <td className={styles.tdActions}>
                  <button
                    type="button"
                    className={styles.removeButton}
                    onClick={() => handleRemoveRow(row.id)}
                    aria-label={`Eliminar fila ${index + 1}`}
                  >
                    <Trash size={18} weight="regular" />
                  </button>
                </td>
                {row.error && (
                  <td className={styles.tdError} colSpan={4}>
                    <span className={styles.rowErrorMessage}>
                      <WarningCircle size={14} weight="fill" aria-hidden="true" />
                      {row.error}
                    </span>
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {rows.length === 0 && (
        <p className={styles.emptyMessage}>
          No se detectaron datos. Agrega filas manualmente.
        </p>
      )}

      <div className={styles.actions}>
        <Button variant="secondary" onClick={onCancel} disabled={loading}>
          Cancelar
        </Button>
        <Button
          variant="primary"
          icon={Upload}
          onClick={handleConfirm}
          loading={loading}
          disabled={rows.length === 0}
        >
          Confirmar importación
        </Button>
      </div>
    </div>
  );
}

StudentImportTable.propTypes = {
  initialRows: PropTypes.arrayOf(
    PropTypes.shape({
      nombreCompleto: PropTypes.string,
      numeroDeLista: PropTypes.oneOfType([PropTypes.string, PropTypes.number]),
      error: PropTypes.string,
      isPartial: PropTypes.bool,
    })
  ),
  onConfirm: PropTypes.func.isRequired,
  onCancel: PropTypes.func.isRequired,
  existingListNumbers: PropTypes.arrayOf(PropTypes.number),
  loading: PropTypes.bool,
  importResult: PropTypes.shape({
    imported: PropTypes.number,
    errors: PropTypes.arrayOf(
      PropTypes.shape({
        row: PropTypes.number,
        field: PropTypes.string,
        message: PropTypes.string,
      })
    ),
    total: PropTypes.number,
  }),
};
