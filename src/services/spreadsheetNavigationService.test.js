import { describe, it, expect } from 'vitest';
import {
  findNextEmptyInColumn,
  moveWithinRow,
  calculateColumnProgress
} from './spreadsheetNavigationService.js';

describe('spreadsheetNavigationService', () => {
  // ─── findNextEmptyInColumn ──────────────────────────────────────────────────

  describe('findNextEmptyInColumn', () => {
    it('retorna el índice de la siguiente celda vacía después de currentRow', () => {
      const gradesMap = {
        's1_eval1': { valor: 8 },
        's2_eval1': { valor: 7 }
        // s3 no tiene calificación
      };
      const studentIds = ['s1', 's2', 's3'];
      const result = findNextEmptyInColumn(gradesMap, studentIds, 'eval1', 0);
      expect(result).toBe(2);
    });

    it('retorna null cuando todas las celdas están llenas', () => {
      const gradesMap = {
        's1_eval1': { valor: 8 },
        's2_eval1': { valor: 7 },
        's3_eval1': { valor: 9 }
      };
      const studentIds = ['s1', 's2', 's3'];
      const result = findNextEmptyInColumn(gradesMap, studentIds, 'eval1', 0);
      expect(result).toBeNull();
    });

    it('envuelve (wrap around) al inicio cuando no hay vacía después de currentRow', () => {
      const gradesMap = {
        's2_eval1': { valor: 7 },
        's3_eval1': { valor: 9 }
        // s1 no tiene calificación
      };
      const studentIds = ['s1', 's2', 's3'];
      // Estamos en fila 1, las filas 2 están llenas, debe envolver a fila 0
      const result = findNextEmptyInColumn(gradesMap, studentIds, 'eval1', 1);
      expect(result).toBe(0);
    });

    it('retorna null cuando studentIds está vacío', () => {
      const result = findNextEmptyInColumn({}, [], 'eval1', 0);
      expect(result).toBeNull();
    });

    it('encuentra la celda vacía inmediatamente después de currentRow', () => {
      const gradesMap = {
        's1_eval1': { valor: 8 }
        // s2 vacía
      };
      const studentIds = ['s1', 's2', 's3'];
      const result = findNextEmptyInColumn(gradesMap, studentIds, 'eval1', 0);
      expect(result).toBe(1);
    });

    it('no retorna la misma fila actual aunque esté vacía', () => {
      const gradesMap = {};
      const studentIds = ['s1', 's2', 's3'];
      // currentRow es 0 (vacía), pero debe buscar a partir de 1
      const result = findNextEmptyInColumn(gradesMap, studentIds, 'eval1', 0);
      expect(result).toBe(1);
    });
  });

  // ─── moveWithinRow ──────────────────────────────────────────────────────────

  describe('moveWithinRow', () => {
    it('retorna currentCol + 1 para forward cuando no está en el borde', () => {
      expect(moveWithinRow(0, 5, 'forward')).toBe(1);
      expect(moveWithinRow(2, 5, 'forward')).toBe(3);
      expect(moveWithinRow(3, 5, 'forward')).toBe(4);
    });

    it('retorna null para forward cuando está en la última columna', () => {
      expect(moveWithinRow(4, 5, 'forward')).toBeNull();
    });

    it('retorna currentCol - 1 para backward cuando no está en el borde', () => {
      expect(moveWithinRow(4, 5, 'backward')).toBe(3);
      expect(moveWithinRow(2, 5, 'backward')).toBe(1);
      expect(moveWithinRow(1, 5, 'backward')).toBe(0);
    });

    it('retorna null para backward cuando está en la primera columna', () => {
      expect(moveWithinRow(0, 5, 'backward')).toBeNull();
    });

    it('retorna null cuando totalCols es 0', () => {
      expect(moveWithinRow(0, 0, 'forward')).toBeNull();
      expect(moveWithinRow(0, 0, 'backward')).toBeNull();
    });

    it('retorna null para una sola columna en forward', () => {
      expect(moveWithinRow(0, 1, 'forward')).toBeNull();
    });

    it('retorna null para una sola columna en backward', () => {
      expect(moveWithinRow(0, 1, 'backward')).toBeNull();
    });
  });

  // ─── calculateColumnProgress ────────────────────────────────────────────────

  describe('calculateColumnProgress', () => {
    it('retorna progreso correcto con algunas celdas llenas', () => {
      const gradesMap = {
        's1_eval1': { valor: 8 },
        's2_eval1': { valor: 7 }
      };
      const studentIds = ['s1', 's2', 's3'];
      const result = calculateColumnProgress(gradesMap, studentIds, 'eval1');
      expect(result).toEqual({ captured: 2, total: 3, isComplete: false });
    });

    it('retorna isComplete true cuando todas las celdas están llenas', () => {
      const gradesMap = {
        's1_eval1': { valor: 8 },
        's2_eval1': { valor: 7 },
        's3_eval1': { valor: 9 }
      };
      const studentIds = ['s1', 's2', 's3'];
      const result = calculateColumnProgress(gradesMap, studentIds, 'eval1');
      expect(result).toEqual({ captured: 3, total: 3, isComplete: true });
    });

    it('retorna progreso vacío cuando no hay calificaciones', () => {
      const gradesMap = {};
      const studentIds = ['s1', 's2', 's3'];
      const result = calculateColumnProgress(gradesMap, studentIds, 'eval1');
      expect(result).toEqual({ captured: 0, total: 3, isComplete: false });
    });

    it('retorna isComplete true con lista de estudiantes vacía', () => {
      const gradesMap = {};
      const result = calculateColumnProgress(gradesMap, [], 'eval1');
      expect(result).toEqual({ captured: 0, total: 0, isComplete: true });
    });

    it('no cuenta calificaciones de otras evaluaciones', () => {
      const gradesMap = {
        's1_eval1': { valor: 8 },
        's1_eval2': { valor: 9 },
        's2_eval2': { valor: 7 }
      };
      const studentIds = ['s1', 's2'];
      const result = calculateColumnProgress(gradesMap, studentIds, 'eval1');
      expect(result).toEqual({ captured: 1, total: 2, isComplete: false });
    });
  });
});
