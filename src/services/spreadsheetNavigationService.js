/**
 * Servicio de navegación para el spreadsheet de calificaciones.
 * Provee funciones puras para calcular la siguiente celda vacía,
 * navegación Tab/Shift+Tab dentro de filas, y progreso por columna.
 */

// ─── Funciones puras ────────────────────────────────────────────────────────────

/**
 * Encuentra la siguiente celda vacía en una columna, comenzando desde la fila dada.
 * Busca desde currentRow + 1 hacia abajo, y si llega al final envuelve (wrap around)
 * buscando desde el inicio hasta currentRow. Si todas las celdas están llenas, retorna null.
 * @param {Object} gradesMap - Mapa de calificaciones { `${studentId}_${evalId}`: grade }
 * @param {Array<string>} studentIds - IDs de estudiantes ordenados como se muestran
 * @param {string} evaluationId - ID de la evaluación (columna)
 * @param {number} currentRow - Fila actual (índice 0-based)
 * @returns {number | null} Índice de la siguiente fila vacía, o null si columna completa
 */
export function findNextEmptyInColumn(gradesMap, studentIds, evaluationId, currentRow) {
  const total = studentIds.length;

  if (total === 0) {
    return null;
  }

  // Buscar desde currentRow + 1 hasta el final, luego wrap desde 0 hasta currentRow
  for (let i = 1; i <= total; i++) {
    const index = (currentRow + i) % total;
    const key = `${studentIds[index]}_${evaluationId}`;
    if (!(key in gradesMap)) {
      return index;
    }
  }

  // Todas las celdas están llenas
  return null;
}

/**
 * Calcula la posición destino al presionar Tab o Shift+Tab.
 * @param {number} currentCol - Columna actual (0-based)
 * @param {number} totalCols - Total de columnas
 * @param {'forward' | 'backward'} direction - Dirección de movimiento
 * @returns {number | null} Nueva columna o null si ya está en el borde
 */
export function moveWithinRow(currentCol, totalCols, direction) {
  if (totalCols <= 0) {
    return null;
  }

  if (direction === 'forward') {
    return currentCol < totalCols - 1 ? currentCol + 1 : null;
  }

  if (direction === 'backward') {
    return currentCol > 0 ? currentCol - 1 : null;
  }

  return null;
}

/**
 * Calcula el progreso de captura para una columna.
 * @param {Object} gradesMap - Mapa de calificaciones
 * @param {Array<string>} studentIds - IDs de estudiantes visibles
 * @param {string} evaluationId - ID de la evaluación
 * @returns {{ captured: number, total: number, isComplete: boolean }}
 */
export function calculateColumnProgress(gradesMap, studentIds, evaluationId) {
  const total = studentIds.length;
  let captured = 0;

  for (const studentId of studentIds) {
    const key = `${studentId}_${evaluationId}`;
    if (key in gradesMap) {
      captured++;
    }
  }

  return {
    captured,
    total,
    isComplete: captured === total
  };
}
