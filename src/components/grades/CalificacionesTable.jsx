import PropTypes from 'prop-types';
import CalificacionesCell from './CalificacionesCell';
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
}) {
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

  return (
    <div className={styles.tableWrapper} aria-label="Tabla de calificaciones">
      <table className={styles.table}>
        <thead>
          <tr>
            <th className={`${styles.stickyColumn} ${styles.headerCell} ${styles.studentHeader}`}>
              Estudiante
            </th>
            {evaluations.map((evaluation) => (
              <th key={evaluation.id} className={styles.headerCell}>
                <div className={styles.evalHeader}>
                  {evaluation.temaNombre && (
                    <span className={styles.evalTopic} title={evaluation.temaNombre}>
                      {evaluation.temaNombre}
                    </span>
                  )}
                  <span className={styles.evalName} title={evaluation.nombre}>
                    {evaluation.nombre}
                  </span>
                </div>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {students.map((student) => (
            <tr key={student.id}>
              <td className={`${styles.stickyColumn} ${styles.nameCell}`} title={student.nombreCompleto}>
                {student.nombreCompleto}
              </td>
              {evaluations.map((evaluation) => {
                const cellKey = `${student.id}_${evaluation.id}`;
                const grade = gradesMap[cellKey];
                const value = grade ? grade.valor : null;

                return (
                  <td key={evaluation.id} className={styles.gradeCell}>
                    <CalificacionesCell
                      studentId={student.id}
                      evaluationId={evaluation.id}
                      value={value}
                      umbrales={umbrales}
                      onSave={onSaveGrade}
                      isSaving={savingCellKey === cellKey}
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
};
