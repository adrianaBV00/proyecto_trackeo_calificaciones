import { useRef, useCallback, useEffect } from 'react';
import PropTypes from 'prop-types';
import CalificacionesCell from './CalificacionesCell';
import ColumnProgressIndicator from './ColumnProgressIndicator';
import { calculateColumnProgress } from '../../services/spreadsheetNavigationService.js';
import styles from './CalificacionesTable.module.css';

/**
 * Tabla tipo spreadsheet de calificaciones.
 * - Estudiantes en filas, evaluaciones en columnas.
 * - Columna de nombres sticky con scroll horizontal.
 * - Headers muestran nombre del tema y nombre de evaluación.
 * - Estado vacío cuando no hay estudiantes o evaluaciones.
 * - Integra CalificacionesCell para cada celda de calificación.
 */
export default function CalificacionesTable({
  students,
  evaluations,
  gradesMap,
  umbrales,
  onSaveGrade,
  savingCellKey,
  onCellKeyDown,
  focusedCell,
  autoEditOnFocus = false,
  columnComplete,
}) {
  // Hooks deben ir ANTES de cualquier return condicional
  const cellRefsMap = useRef({});

  // Handler de keyDown para una celda específica
  const makeCellKeyDownHandler = useCallback((rowIndex, colIndex) => {
    return (e) => {
      if (onCellKeyDown) {
        onCellKeyDown(e, rowIndex, colIndex);
      }
    };
  }, [onCellKeyDown]);

  // Efecto para enfocar programáticamente la celda cuando cambia focusedCell
  useEffect(() => {
    if (focusedCell) {
      const key = `${focusedCell.row}_${focusedCell.col}`;
      const el = cellRefsMap.current[key];
      if (el && el.focus) {
        el.focus();
      }
    }
  }, [focusedCell]);

  // Estado vacío: sin estudiantes
  if (!students || students.length === 0) {
    return (
      <div className={styles.emptyState} role="status">
        <p className={styles.emptyMessage}>
          No hay estudiantes activos en este grupo
        </p>
      </div>
    );
  }

  // Estado vacío: sin evaluaciones
  if (!evaluations || evaluations.length === 0) {
    return (
      <div className={styles.emptyState} role="status">
        <p className={styles.emptyMessage}>
          No hay evaluaciones para los filtros seleccionados
        </p>
      </div>
    );
  }

  const studentIds = students.map((s) => s.id);

  /**
   * Obtiene o crea un ref para la celda en la posición dada.
   * Se usa como callback ref en el renderizado de celdas.
   */
  function getCellRefCallback(rowIndex, colIndex) {
    return (el) => {
      const key = `${rowIndex}_${colIndex}`;
      cellRefsMap.current[key] = el;
    };
  }

  return (
    <div className={styles.tableWrapper} aria-label="Tabla de calificaciones">
      <table className={styles.table}>
        <thead>
          <tr>
            <th className={`${styles.stickyColumn} ${styles.headerCell} ${styles.studentHeader}`}>
              Estudiante
            </th>
            {evaluations.map((evaluation) => {
              const { captured, total } = calculateColumnProgress(gradesMap, studentIds, evaluation.id);
              const isComplete = captured === total && total > 0;
              return (
                <th
                  key={evaluation.id}
                  className={`${styles.headerCell} ${columnComplete && isComplete ? styles.columnCompleteFlash : ''}`}
                >
                  <div className={styles.evalHeader}>
                    {evaluation.temaNombre && (
                      <span className={styles.evalTopic} title={evaluation.temaNombre}>
                        {evaluation.temaNombre}
                      </span>
                    )}
                    <span className={styles.evalName} title={evaluation.nombre}>
                      {evaluation.nombre}
                    </span>
                    {evaluation.concepto && (
                      <span className={styles.evalConcepto} title={evaluation.concepto}>
                        {evaluation.concepto}
                      </span>
                    )}
                    <ColumnProgressIndicator captured={captured} total={total} />
                  </div>
                </th>
              );
            })}
          </tr>
        </thead>
        <tbody>
          {students.map((student, rowIndex) => (
            <tr key={student.id}>
              <td className={`${styles.stickyColumn} ${styles.nameCell}`} title={student.nombreCompleto}>
                {student.nombreCompleto}
              </td>
              {evaluations.map((evaluation, colIndex) => {
                const cellKey = `${student.id}_${evaluation.id}`;
                const grade = gradesMap[cellKey];
                const value = grade ? grade.valor : null;

                return (
                  <td key={evaluation.id} className={styles.gradeCell}>
                    <CalificacionesCell
                      studentId={student.id}
                      evaluationId={evaluation.id}
                      temaId={evaluation.temaId}
                      value={value}
                      umbrales={umbrales}
                      onSave={onSaveGrade}
                      isSaving={savingCellKey === cellKey}
                      autoEdit={autoEditOnFocus && focusedCell?.row === rowIndex && focusedCell?.col === colIndex}
                      onKeyDown={makeCellKeyDownHandler(rowIndex, colIndex)}
                      cellRef={getCellRefCallback(rowIndex, colIndex)}
                    />
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

CalificacionesTable.propTypes = {
  students: PropTypes.array.isRequired,
  evaluations: PropTypes.array.isRequired,
  gradesMap: PropTypes.object.isRequired,
  umbrales: PropTypes.shape({
    verde: PropTypes.number.isRequired,
    amarillo: PropTypes.number.isRequired,
  }).isRequired,
  onSaveGrade: PropTypes.func.isRequired,
  savingCellKey: PropTypes.string,
  onCellKeyDown: PropTypes.func,
  focusedCell: PropTypes.shape({ row: PropTypes.number, col: PropTypes.number }),
  autoEditOnFocus: PropTypes.bool,
  columnComplete: PropTypes.bool,
};
