import { useState, useCallback, useRef, useEffect } from 'react';
import { findNextEmptyInColumn, moveWithinRow } from '../services/spreadsheetNavigationService';

/**
 * Hook de navegación por teclado para el grid de calificaciones.
 *
 * Mejoras de accesibilidad para maestros:
 * - Flechas ↑↓←→ mueven entre celdas en modo lectura
 * - Enter guarda y baja a la siguiente fila (flujo natural: misma evaluación, siguiente alumno)
 * - Tab/Shift+Tab mueven horizontalmente (misma fila, siguiente/anterior evaluación)
 * - Typing a digit/dot while a cell is focused starts editing immediately (no click needed)
 * - After save, auto-advances to next empty cell in column and opens it for editing
 *
 * @param {{ students: Array, evaluations: Array, gradesMap: Object }} gridState
 */
export function useKeyboardNavigation(gridState) {
  const { students, evaluations, gradesMap } = gridState;

  const [focusedCell, setFocusedCell] = useState(null);
  const [autoEditOnFocus, setAutoEditOnFocus] = useState(false);
  const [columnComplete, setColumnComplete] = useState(false);
  const columnCompleteTimerRef = useRef(null);

  useEffect(() => {
    return () => {
      if (columnCompleteTimerRef.current) clearTimeout(columnCompleteTimerRef.current);
    };
  }, []);

  const totalRows = students.length;
  const totalCols = evaluations.length;

  /**
   * Gestiona eventos de teclado cuando una celda está enfocada (en modo lectura).
   * Las celdas en modo edición manejan sus propias teclas internamente.
   */
  const handleCellKeyDown = useCallback((e, row, col) => {
    // ─── Arrow keys: navigate between cells ───────────────────────────────
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (row < totalRows - 1) {
        setFocusedCell({ row: row + 1, col });
        setAutoEditOnFocus(false);
      }
      return;
    }
    if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (row > 0) {
        setFocusedCell({ row: row - 1, col });
        setAutoEditOnFocus(false);
      }
      return;
    }
    if (e.key === 'ArrowRight') {
      e.preventDefault();
      if (col < totalCols - 1) {
        setFocusedCell({ row, col: col + 1 });
        setAutoEditOnFocus(false);
      }
      return;
    }
    if (e.key === 'ArrowLeft') {
      e.preventDefault();
      if (col > 0) {
        setFocusedCell({ row, col: col - 1 });
        setAutoEditOnFocus(false);
      }
      return;
    }

    // ─── Tab / Shift+Tab: move within row ─────────────────────────────────
    if (e.key === 'Tab') {
      e.preventDefault();
      const direction = e.shiftKey ? 'backward' : 'forward';
      const nextCol = moveWithinRow(col, totalCols, direction);
      if (nextCol !== null) {
        setFocusedCell({ row, col: nextCol });
        setAutoEditOnFocus(false);
      }
      return;
    }

    // ─── Enter: save is handled by cell, but in read mode it opens editing ──
    if (e.key === 'Enter') {
      e.preventDefault();
      // Signal the cell to open editing
      setFocusedCell({ row, col });
      setAutoEditOnFocus(true);
      return;
    }
  }, [totalRows, totalCols]);

  /**
   * Called after a grade is saved.
   * Moves to the next row (same column) and auto-opens for editing.
   * If column is complete, flashes the indicator.
   */
  const handleCellSaved = useCallback((row, col) => {
    const studentIds = students.map(s => s.id);
    const evaluationId = evaluations[col]?.id;
    if (!evaluationId) return;

    // Try next row in same column (wrap not needed — just go to next empty or next row)
    const nextRow = findNextEmptyInColumn(gradesMap, studentIds, evaluationId, row);

    if (nextRow !== null) {
      setFocusedCell({ row: nextRow, col });
      setAutoEditOnFocus(true); // auto-open for editing
    } else {
      // Column complete
      setColumnComplete(true);
      setAutoEditOnFocus(false);
      if (columnCompleteTimerRef.current) clearTimeout(columnCompleteTimerRef.current);
      columnCompleteTimerRef.current = setTimeout(() => {
        setColumnComplete(false);
        columnCompleteTimerRef.current = null;
      }, 1500);
    }
  }, [students, evaluations, gradesMap]);

  return {
    focusedCell,
    setFocusedCell,
    autoEditOnFocus,
    setAutoEditOnFocus,
    handleCellKeyDown,
    handleCellSaved,
    columnComplete,
  };
}

export default useKeyboardNavigation;
