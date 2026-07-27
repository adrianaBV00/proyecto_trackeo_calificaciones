import { useState, useCallback, useRef, useEffect } from 'react';
import { findNextEmptyInColumn, moveWithinRow } from '../services/spreadsheetNavigationService';

/**
 * Hook para gestionar navegación por teclado en el grid de calificaciones.
 *
 * Comportamiento:
 * - handleCellKeyDown: gestiona Tab (forward), Shift+Tab (backward) y Enter (delegado a save)
 * - handleCellSaved: tras guardar, busca la siguiente celda vacía en la columna;
 *   si no hay más, dispara el indicador columnComplete brevemente (~1.5s)
 *
 * @param {{ students: Array, evaluations: Array, gradesMap: Object, quickCapture: boolean }} gridState
 * @returns {{
 *   focusedCell: { row: number, col: number } | null,
 *   setFocusedCell: Function,
 *   handleCellKeyDown: (e: KeyboardEvent, row: number, col: number) => void,
 *   handleCellSaved: (row: number, col: number) => void,
 *   columnComplete: boolean
 * }}
 */
export function useKeyboardNavigation(gridState) {
  const { students, evaluations, gradesMap } = gridState;

  const [focusedCell, setFocusedCell] = useState(null);
  const [columnComplete, setColumnComplete] = useState(false);
  const columnCompleteTimerRef = useRef(null);

  // Limpiar timer al desmontar
  useEffect(() => {
    return () => {
      if (columnCompleteTimerRef.current) {
        clearTimeout(columnCompleteTimerRef.current);
      }
    };
  }, []);

  /**
   * Gestiona eventos de teclado en una celda del grid.
   * - Tab → avanza a la siguiente columna en la misma fila
   * - Shift+Tab → retrocede a la columna anterior en la misma fila
   * - Enter → no-op aquí (se delega a handleCellSaved tras guardar)
   * @param {KeyboardEvent} e - Evento de teclado
   * @param {number} row - Fila actual (0-based)
   * @param {number} col - Columna actual (0-based)
   */
  const handleCellKeyDown = useCallback((e, row, col) => {
    const totalCols = evaluations.length;

    if (e.key === 'Tab') {
      e.preventDefault();
      const direction = e.shiftKey ? 'backward' : 'forward';
      const nextCol = moveWithinRow(col, totalCols, direction);

      if (nextCol !== null) {
        setFocusedCell({ row, col: nextCol });
      }
      // Si nextCol es null, el foco se queda en la celda actual (borde)
    }
    // Enter se maneja externamente via handleCellSaved después del guardado
  }, [evaluations]);

  /**
   * Se invoca después de guardar una calificación exitosamente.
   * Busca la siguiente celda vacía en la misma columna (evaluación).
   * Si no hay más celdas vacías, activa el indicador columnComplete por ~1.5s.
   * @param {number} row - Fila donde se guardó la calificación
   * @param {number} col - Columna donde se guardó la calificación
   */
  const handleCellSaved = useCallback((row, col) => {
    const studentIds = students.map(s => s.id);
    const evaluationId = evaluations[col]?.id;

    if (!evaluationId) return;

    const nextRow = findNextEmptyInColumn(gradesMap, studentIds, evaluationId, row);

    if (nextRow !== null) {
      setFocusedCell({ row: nextRow, col });
    } else {
      // Columna completa — flash visual
      setColumnComplete(true);

      // Limpiar timer previo si existe
      if (columnCompleteTimerRef.current) {
        clearTimeout(columnCompleteTimerRef.current);
      }

      columnCompleteTimerRef.current = setTimeout(() => {
        setColumnComplete(false);
        columnCompleteTimerRef.current = null;
      }, 1500);
    }
  }, [students, evaluations, gradesMap]);

  return {
    focusedCell,
    setFocusedCell,
    handleCellKeyDown,
    handleCellSaved,
    columnComplete
  };
}

export default useKeyboardNavigation;
