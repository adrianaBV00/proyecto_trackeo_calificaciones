import { describe, it, expect } from 'vitest';
import {
  calcularPromedio,
  calcularPromedioPonderado,
  calcularPromediosFila,
  calcularPromediosColumna,
  calcularPromediosPorPeriodo
} from './promedioService.js';

describe('promedioService', () => {
  describe('calcularPromedio', () => {
    it('retorna null para array vacío', () => {
      expect(calcularPromedio([])).toBe(null);
    });

    it('retorna null para input no-array', () => {
      expect(calcularPromedio(null)).toBe(null);
      expect(calcularPromedio(undefined)).toBe(null);
    });

    it('calcula promedio de un solo valor', () => {
      expect(calcularPromedio([8])).toBe(8);
    });

    it('calcula promedio de múltiples valores', () => {
      expect(calcularPromedio([8, 9, 7])).toBe(8);
    });

    it('redondea a 1 decimal', () => {
      // (8 + 9 + 7 + 6) / 4 = 7.5
      expect(calcularPromedio([8, 9, 7, 6])).toBe(7.5);
      // (10 + 9 + 8) / 3 = 9.0
      expect(calcularPromedio([10, 9, 8])).toBe(9);
      // (7 + 8 + 9) / 3 = 8.0
      expect(calcularPromedio([7, 8, 9])).toBe(8);
      // (5 + 6 + 7) / 3 = 6.0
      expect(calcularPromedio([5, 6, 7])).toBe(6);
    });

    it('maneja calificaciones con decimales', () => {
      // (8.5 + 9.5) / 2 = 9.0
      expect(calcularPromedio([8.5, 9.5])).toBe(9);
    });

    it('maneja el rango completo 0-10', () => {
      expect(calcularPromedio([0])).toBe(0);
      expect(calcularPromedio([10])).toBe(10);
      expect(calcularPromedio([0, 10])).toBe(5);
    });
  });

  describe('calcularPromedioPonderado', () => {
    it('retorna null para array vacío', () => {
      expect(calcularPromedioPonderado([])).toBe(null);
    });

    it('retorna null para input no-array', () => {
      expect(calcularPromedioPonderado(null)).toBe(null);
      expect(calcularPromedioPonderado(undefined)).toBe(null);
    });

    it('retorna null si todos los valores son null', () => {
      expect(calcularPromedioPonderado([
        { valor: null, peso: 50 },
        { valor: null, peso: 50 }
      ])).toBe(null);
    });

    it('calcula promedio ponderado correctamente', () => {
      // (8 * 40 + 9 * 60) / (40 + 60) = (320 + 540) / 100 = 8.6
      expect(calcularPromedioPonderado([
        { valor: 8, peso: 40 },
        { valor: 9, peso: 60 }
      ])).toBe(8.6);
    });

    it('excluye pares con valor null', () => {
      // Solo cuenta el primer item: 8 * 40 / 40 = 8.0
      expect(calcularPromedioPonderado([
        { valor: 8, peso: 40 },
        { valor: null, peso: 60 }
      ])).toBe(8);
    });

    it('maneja un solo item válido', () => {
      expect(calcularPromedioPonderado([
        { valor: 7.5, peso: 100 }
      ])).toBe(7.5);
    });

    it('redondea a 1 decimal', () => {
      // (7 * 33 + 8 * 33 + 9 * 34) / 100 = (231 + 264 + 306) / 100 = 8.01 → 8.0
      expect(calcularPromedioPonderado([
        { valor: 7, peso: 33 },
        { valor: 8, peso: 33 },
        { valor: 9, peso: 34 }
      ])).toBe(8);
    });
  });

  describe('calcularPromediosFila', () => {
    it('retorna objeto vacío para inputs nulos', () => {
      expect(calcularPromediosFila(null, [])).toEqual({});
      expect(calcularPromediosFila({}, null)).toEqual({});
    });

    it('calcula promedios por estudiante', () => {
      const gradesMap = {
        'est1': { 'eval1': 8, 'eval2': 9, 'eval3': 7 },
        'est2': { 'eval1': 6, 'eval2': 7, 'eval3': 8 }
      };
      const evaluacionIds = ['eval1', 'eval2', 'eval3'];

      const resultado = calcularPromediosFila(gradesMap, evaluacionIds);

      expect(resultado['est1']).toBe(8);
      expect(resultado['est2']).toBe(7);
    });

    it('retorna null para estudiante sin calificaciones en evaluaciones visibles', () => {
      const gradesMap = {
        'est1': { 'eval99': 8 } // eval99 no está en evaluacionIds
      };
      const evaluacionIds = ['eval1', 'eval2'];

      const resultado = calcularPromediosFila(gradesMap, evaluacionIds);

      expect(resultado['est1']).toBe(null);
    });

    it('ignora evaluaciones no listadas en evaluacionIds', () => {
      const gradesMap = {
        'est1': { 'eval1': 8, 'eval2': 9, 'eval3': 10 }
      };
      const evaluacionIds = ['eval1', 'eval2']; // eval3 no incluida

      const resultado = calcularPromediosFila(gradesMap, evaluacionIds);

      expect(resultado['est1']).toBe(8.5);
    });
  });

  describe('calcularPromediosColumna', () => {
    it('retorna objeto vacío para inputs nulos', () => {
      expect(calcularPromediosColumna(null, [])).toEqual({});
      expect(calcularPromediosColumna({}, null)).toEqual({});
    });

    it('calcula promedios por evaluación', () => {
      const gradesMap = {
        'est1': { 'eval1': 8, 'eval2': 9 },
        'est2': { 'eval1': 6, 'eval2': 7 },
        'est3': { 'eval1': 10, 'eval2': 8 }
      };
      const estudianteIds = ['est1', 'est2', 'est3'];

      const resultado = calcularPromediosColumna(gradesMap, estudianteIds);

      // eval1: (8+6+10)/3 = 8
      expect(resultado['eval1']).toBe(8);
      // eval2: (9+7+8)/3 = 8
      expect(resultado['eval2']).toBe(8);
    });

    it('retorna null para evaluación sin calificaciones', () => {
      const gradesMap = {
        'est1': {},
        'est2': {}
      };
      const estudianteIds = ['est1', 'est2'];

      const resultado = calcularPromediosColumna(gradesMap, estudianteIds);

      expect(resultado).toEqual({});
    });

    it('solo incluye estudiantes activos (listados en estudianteIds)', () => {
      const gradesMap = {
        'est1': { 'eval1': 10 },
        'est2': { 'eval1': 6 },
        'est3': { 'eval1': 8 } // est3 no está en estudianteIds
      };
      const estudianteIds = ['est1', 'est2'];

      const resultado = calcularPromediosColumna(gradesMap, estudianteIds);

      // Solo est1 y est2: (10+6)/2 = 8
      expect(resultado['eval1']).toBe(8);
    });
  });

  describe('calcularPromediosPorPeriodo', () => {
    it('retorna array vacío para input no-array', () => {
      expect(calcularPromediosPorPeriodo(null)).toEqual([]);
      expect(calcularPromediosPorPeriodo(undefined)).toEqual([]);
    });

    it('calcula promedio por periodo', () => {
      const datos = [
        { periodoId: 'p1', calificaciones: [8, 9, 7] },
        { periodoId: 'p2', calificaciones: [9, 10, 8] }
      ];

      const resultado = calcularPromediosPorPeriodo(datos);

      expect(resultado).toEqual([
        { periodoId: 'p1', promedio: 8 },
        { periodoId: 'p2', promedio: 9 }
      ]);
    });

    it('retorna null para periodo sin calificaciones', () => {
      const datos = [
        { periodoId: 'p1', calificaciones: [8, 9] },
        { periodoId: 'p2', calificaciones: [] }
      ];

      const resultado = calcularPromediosPorPeriodo(datos);

      expect(resultado).toEqual([
        { periodoId: 'p1', promedio: 8.5 },
        { periodoId: 'p2', promedio: null }
      ]);
    });

    it('maneja calificaciones null/undefined graciosamente', () => {
      const datos = [
        { periodoId: 'p1', calificaciones: null }
      ];

      const resultado = calcularPromediosPorPeriodo(datos);

      expect(resultado).toEqual([
        { periodoId: 'p1', promedio: null }
      ]);
    });
  });
});
