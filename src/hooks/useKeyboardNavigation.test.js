import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import { useKeyboardNavigation } from './useKeyboardNavigation';

describe('useKeyboardNavigation', () => {
  const students = [
    { id: 's1', nombreCompleto: 'Ana' },
    { id: 's2', nombreCompleto: 'Beto' },
    { id: 's3', nombreCompleto: 'Carlos' }
  ];

  const evaluations = [
    { id: 'e1', nombre: 'Eval 1' },
    { id: 'e2', nombre: 'Eval 2' },
    { id: 'e3', nombre: 'Eval 3' }
  ];

  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('inicializa con focusedCell null y columnComplete false', () => {
    const { result } = renderHook(() =>
      useKeyboardNavigation({ students, evaluations, gradesMap: {}, quickCapture: false })
    );

    expect(result.current.focusedCell).toBeNull();
    expect(result.current.columnComplete).toBe(false);
  });

  it('setFocusedCell actualiza la celda enfocada', () => {
    const { result } = renderHook(() =>
      useKeyboardNavigation({ students, evaluations, gradesMap: {}, quickCapture: false })
    );

    act(() => {
      result.current.setFocusedCell({ row: 1, col: 2 });
    });

    expect(result.current.focusedCell).toEqual({ row: 1, col: 2 });
  });

  describe('handleCellKeyDown - Tab', () => {
    it('Tab mueve el foco a la siguiente columna', () => {
      const { result } = renderHook(() =>
        useKeyboardNavigation({ students, evaluations, gradesMap: {}, quickCapture: false })
      );

      const event = { key: 'Tab', shiftKey: false, preventDefault: vi.fn() };

      act(() => {
        result.current.handleCellKeyDown(event, 0, 0);
      });

      expect(event.preventDefault).toHaveBeenCalled();
      expect(result.current.focusedCell).toEqual({ row: 0, col: 1 });
    });

    it('Shift+Tab mueve el foco a la columna anterior', () => {
      const { result } = renderHook(() =>
        useKeyboardNavigation({ students, evaluations, gradesMap: {}, quickCapture: false })
      );

      const event = { key: 'Tab', shiftKey: true, preventDefault: vi.fn() };

      act(() => {
        result.current.handleCellKeyDown(event, 1, 2);
      });

      expect(result.current.focusedCell).toEqual({ row: 1, col: 1 });
    });

    it('Tab en última columna no mueve el foco', () => {
      const { result } = renderHook(() =>
        useKeyboardNavigation({ students, evaluations, gradesMap: {}, quickCapture: false })
      );

      const event = { key: 'Tab', shiftKey: false, preventDefault: vi.fn() };

      act(() => {
        result.current.handleCellKeyDown(event, 0, 2);
      });

      // focusedCell se queda null (no se actualizó)
      expect(result.current.focusedCell).toBeNull();
    });

    it('Shift+Tab en primera columna no mueve el foco', () => {
      const { result } = renderHook(() =>
        useKeyboardNavigation({ students, evaluations, gradesMap: {}, quickCapture: false })
      );

      const event = { key: 'Tab', shiftKey: true, preventDefault: vi.fn() };

      act(() => {
        result.current.handleCellKeyDown(event, 0, 0);
      });

      expect(result.current.focusedCell).toBeNull();
    });
  });

  describe('handleCellSaved', () => {
    it('avanza a la siguiente celda vacía en la misma columna', () => {
      // s1 tiene calificación, s2 no, s3 no
      const gradesMap = { 's1_e1': 8 };

      const { result } = renderHook(() =>
        useKeyboardNavigation({ students, evaluations, gradesMap, quickCapture: true })
      );

      act(() => {
        result.current.handleCellSaved(0, 0); // Guardó en fila 0, col 0
      });

      // Debe avanzar a fila 1 (s2, que no tiene calificación en e1)
      expect(result.current.focusedCell).toEqual({ row: 1, col: 0 });
    });

    it('activa columnComplete cuando la columna está llena', () => {
      // Todas las celdas de e1 tienen calificación
      const gradesMap = { 's1_e1': 8, 's2_e1': 7, 's3_e1': 9 };

      const { result } = renderHook(() =>
        useKeyboardNavigation({ students, evaluations, gradesMap, quickCapture: true })
      );

      act(() => {
        result.current.handleCellSaved(0, 0);
      });

      expect(result.current.columnComplete).toBe(true);
    });

    it('columnComplete se resetea después de ~1.5s', () => {
      const gradesMap = { 's1_e1': 8, 's2_e1': 7, 's3_e1': 9 };

      const { result } = renderHook(() =>
        useKeyboardNavigation({ students, evaluations, gradesMap, quickCapture: true })
      );

      act(() => {
        result.current.handleCellSaved(0, 0);
      });

      expect(result.current.columnComplete).toBe(true);

      act(() => {
        vi.advanceTimersByTime(1500);
      });

      expect(result.current.columnComplete).toBe(false);
    });

    it('no falla si col apunta a una evaluación inexistente', () => {
      const { result } = renderHook(() =>
        useKeyboardNavigation({ students, evaluations, gradesMap: {}, quickCapture: false })
      );

      // col 99 no existe en evaluations
      act(() => {
        result.current.handleCellSaved(0, 99);
      });

      // No debe crashear, focusedCell permanece null
      expect(result.current.focusedCell).toBeNull();
    });
  });
});
