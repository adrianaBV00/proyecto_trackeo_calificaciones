import { useState, useCallback } from 'react';
import PropTypes from 'prop-types';
import { Check, X, Warning } from '@phosphor-icons/react';
import { LIMITS } from '../../data/constants.js';
import styles from './GradeEditableTable.module.css';

/**
 * Tabla editable para mostrar resultados de OCR.
 * Permite editar nombres y calificaciones, asignar estudiantes
 * no coincidentes, y resalta valores fuera de rango.
 *
 * @param {{ results: Array, students: Array, onConfirm: Function, onCancel: Function }} props
 */
export default function GradeEditableTable({ results = [], students = [], onConfirm, onCancel }) {
  // Estado editable de las filas
  const [rows, setRows] = useState(() =>
    results.map((entry, index) => ({
      id: index,
      nombre: entry.extracted || entry.nombre || '',
      valor: entry.valor ?? '',
      isValid: entry.isValid !== false,
      matchedStudentId: entry.matched?.id || null,
      matchedStudentName: entry.matched?.nombreCompleto || null,
      similarity: entry.similarity || 0,
      isLegible: entry.nombre !== '' && entry.nombre !== undefined,
    }))
  );

  /**
   * Actualiza el valor de calificación de una fila.
   */
  const handleGradeChange = useCallback((rowId, value) => {
    setRows(prev =>
      prev.map(row => {
        if (row.id !== rowId) return row;
        const numValue = value === '' ? '' : Number(value);
        const isValid = value === '' || (
          !isNaN(numValue) &&
          numValue >= LIMITS.MIN_GRADE &&
          numValue <= LIMITS.MAX_GRADE
        );
        return { ...row, valor: value, isValid };
      })
    );
  }, []);

  /**
   * Actualiza el nombre de una fila (celda ilegible).
   */
  const handleNameChange = useCallback((rowId, value) => {
    setRows(prev =>
      prev.map(row => {
        if (row.id !== rowId) return row;
        return { ...row, nombre: value, matchedStudentId: null, matchedStudentName: null };
      })
    );
  }, []);

  /**
   * Asigna un estudiante registrado a una fila no coincidente.
   */
  const handleStudentAssign = useCallback((rowId, studentId) => {
    const student = students.find(s => s.id === studentId);
    setRows(prev =>
      prev.map(row => {
        if (row.id !== rowId) return row;
        return {
          ...row,
          matchedStudentId: student?.id || null,
          matchedStudentName: student?.nombreCompleto || null,
        };
      })
    );
  }, [students]);

  /**
   * Elimina una fila de la tabla.
   */
  const handleRemoveRow = useCallback((rowId) => {
    setRows(prev => prev.filter(row => row.id !== rowId));
  }, []);

  /**
   * Confirma y envía los datos editados.
   */
  const handleConfirm = useCallback(() => {
    const editedResults = rows.map(row => ({
      nombre: row.nombre,
      valor: row.valor === '' ? null : Number(row.valor),
      isValid: row.isValid,
      matchedStudentId: row.matchedStudentId,
      matchedStudentName: row.matchedStudentName,
    }));

    if (onConfirm) {
      onConfirm(editedResults);
    }
  }, [rows, onConfirm]);

  /**
   * Verifica si hay errores de validación pendientes.
   */
  const hasInvalidGrades = rows.some(row => !row.isValid && row.valor !== '');

  return (
    <div className={styles.container}>
      <div className={styles.header}>
        <h4 className={styles.title}>Resultados del procesamiento</h4>
        <p className={styles.subtitle}>
          Verifique y corrija los datos antes de confirmar. Los valores fuera de rango se resaltan en naranja.
        </p>
      </div>

      {/* Tabla editable */}
      <div className={styles.tableWrapper} role="region" aria-label="Tabla de calificaciones extraídas">
        <table className={styles.table}>
          <thead>
            <tr>
              <th className={styles.th}>Estudiante</th>
              <th className={styles.th}>Calificación</th>
              <th className={styles.thActions}>Acciones</th>
            </tr>
          </thead>
          <tbody>
            {rows.map(row => (
              <tr
                key={row.id}
                className={`${styles.tr} ${!row.isValid && row.valor !== '' ? styles.invalidRow : ''} ${!row.matchedStudentId && row.nombre ? styles.unmatchedRow : ''}`}
              >
                {/* Columna estudiante */}
                <td className={styles.td}>
                  {row.matchedStudentId ? (
                    <span className={styles.matchedName}>
                      {row.matchedStudentName}
                    </span>
                  ) : row.nombre ? (
                    <div className={styles.unmatchedCell}>
                      <span className={styles.extractedName}>{row.nombre}</span>
                      <div className={styles.dropdownContainer}>
                        <label className={styles.dropdownLabel} htmlFor={`student-select-${row.id}`}>
                          Asignar estudiante:
                        </label>
                        <select
                          id={`student-select-${row.id}`}
                          className={styles.dropdown}
                          value={row.matchedStudentId || ''}
                          onChange={(e) => handleStudentAssign(row.id, e.target.value)}
                          aria-label={`Asignar estudiante para ${row.nombre}`}
                        >
                          <option value="">— Seleccionar estudiante —</option>
                          {students.map(student => (
                            <option key={student.id} value={student.id}>
                              {student.nombreCompleto}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>
                  ) : (
                    <input
                      type="text"
                      className={styles.nameInput}
                      value={row.nombre}
                      onChange={(e) => handleNameChange(row.id, e.target.value)}
                      placeholder="Nombre no legible — ingrese manualmente"
                      aria-label="Nombre del estudiante"
                    />
                  )}
                </td>

                {/* Columna calificación */}
                <td className={`${styles.td} ${!row.isValid && row.valor !== '' ? styles.invalidCell : ''}`}>
                  <div className={styles.gradeCell}>
                    <input
                      type="number"
                      min={LIMITS.MIN_GRADE}
                      max={LIMITS.MAX_GRADE}
                      step="1"
                      className={`${styles.gradeInput} ${!row.isValid && row.valor !== '' ? styles.invalidInput : ''}`}
                      value={row.valor}
                      onChange={(e) => handleGradeChange(row.id, e.target.value)}
                      placeholder={row.valor === '' ? 'Ilegible' : ''}
                      aria-label={`Calificación para ${row.matchedStudentName || row.nombre || 'estudiante'}`}
                      aria-invalid={!row.isValid && row.valor !== ''}
                    />
                    {!row.isValid && row.valor !== '' && (
                      <Warning
                        size={18}
                        weight="fill"
                        className={styles.warningIcon}
                        aria-label="Valor fuera de rango"
                      />
                    )}
                  </div>
                </td>

                {/* Columna acciones */}
                <td className={styles.tdActions}>
                  <button
                    type="button"
                    className={styles.removeButton}
                    onClick={() => handleRemoveRow(row.id)}
                    aria-label={`Eliminar fila de ${row.matchedStudentName || row.nombre || 'estudiante'}`}
                  >
                    <X size={18} weight="bold" aria-hidden="true" />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Advertencias */}
      {hasInvalidGrades && (
        <p className={styles.warningMessage} role="alert">
          <Warning size={16} weight="fill" aria-hidden="true" />
          Hay calificaciones fuera del rango válido (0-10). Corríjalas antes de confirmar.
        </p>
      )}

      {/* Botones de acción */}
      <div className={styles.buttonGroup}>
        <button
          type="button"
          className={styles.cancelButton}
          onClick={onCancel}
        >
          Cancelar
        </button>
        <button
          type="button"
          className={styles.confirmButton}
          onClick={handleConfirm}
          disabled={rows.length === 0}
          aria-disabled={rows.length === 0}
        >
          <Check size={20} weight="bold" aria-hidden="true" />
          Confirmar calificaciones
        </button>
      </div>
    </div>
  );
}

GradeEditableTable.propTypes = {
  results: PropTypes.arrayOf(
    PropTypes.shape({
      nombre: PropTypes.string,
      extracted: PropTypes.string,
      valor: PropTypes.number,
      isValid: PropTypes.bool,
      matched: PropTypes.shape({
        id: PropTypes.string,
        nombreCompleto: PropTypes.string,
      }),
      similarity: PropTypes.number,
    })
  ),
  students: PropTypes.arrayOf(
    PropTypes.shape({
      id: PropTypes.string.isRequired,
      nombreCompleto: PropTypes.string.isRequired,
    })
  ),
  onConfirm: PropTypes.func,
  onCancel: PropTypes.func,
};
