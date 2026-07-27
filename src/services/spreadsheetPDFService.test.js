import { describe, it, expect } from 'vitest';
import * as fc from 'fast-check';
import { calculateStudentAverage } from './spreadsheetPDFService.js';

describe('spreadsheetPDFService', () => {
  describe('calculateStudentAverage', () => {
    // ─── Unit Tests ─────────────────────────────────────────────────────────────

    it('retorna null si no hay evaluaciones', () => {
      const gradesMap = {};
      expect(calculateStudentAverage(gradesMap, 'student1', [])).toBeNull();
    });

    it('retorna null si todas las calificaciones son null/undefined', () => {
      const gradesMap = {
        'student1_eval1': null,
        'student1_eval2': undefined
      };
      expect(calculateStudentAverage(gradesMap, 'student1', ['eval1', 'eval2'])).toBeNull();
    });

    it('retorna null si no existen entradas en gradesMap para el estudiante', () => {
      const gradesMap = {
        'student2_eval1': { valor: 8 }
      };
      expect(calculateStudentAverage(gradesMap, 'student1', ['eval1'])).toBeNull();
    });

    it('calcula promedio correcto con valores numéricos directos', () => {
      const gradesMap = {
        'student1_eval1': 8,
        'student1_eval2': 10,
        'student1_eval3': 6
      };
      expect(calculateStudentAverage(gradesMap, 'student1', ['eval1', 'eval2', 'eval3'])).toBe(8);
    });

    it('calcula promedio correcto con objetos { valor }', () => {
      const gradesMap = {
        'student1_eval1': { valor: 9 },
        'student1_eval2': { valor: 7 }
      };
      expect(calculateStudentAverage(gradesMap, 'student1', ['eval1', 'eval2'])).toBe(8);
    });

    it('ignora celdas sin calificación en el cálculo del promedio', () => {
      const gradesMap = {
        'student1_eval1': { valor: 10 },
        // eval2 no existe en el mapa
        'student1_eval3': { valor: 6 }
      };
      expect(calculateStudentAverage(gradesMap, 'student1', ['eval1', 'eval2', 'eval3'])).toBe(8);
    });

    it('maneja objetos con valor null', () => {
      const gradesMap = {
        'student1_eval1': { valor: null },
        'student1_eval2': { valor: 8 }
      };
      expect(calculateStudentAverage(gradesMap, 'student1', ['eval1', 'eval2'])).toBe(8);
    });

    it('retorna el valor único si solo hay una calificación', () => {
      const gradesMap = {
        'student1_eval1': { valor: 7.5 }
      };
      expect(calculateStudentAverage(gradesMap, 'student1', ['eval1'])).toBe(7.5);
    });

    // ─── Property-Based Test ────────────────────────────────────────────────────

    // Feature: integracion-modulos-ux, Property 7: Student average calculation
    // **Validates: Requirements 7.4**
    it('Property 7: calculateStudentAverage retorna la media aritmética de calificaciones no-null o null si no hay calificaciones', () => {
      const studentIdArb = fc.uuid();
      const evaluationIdArb = fc.uuid();

      // Generar un array de evaluationIds
      const evaluationIdsArb = fc.array(evaluationIdArb, { minLength: 1, maxLength: 10 });

      // Generar un valor de calificación: number en [0,10] o null para simular celda vacía
      const gradeValueArb = fc.oneof(
        fc.float({ min: 0, max: 10, noNaN: true, noDefaultInfinity: true }),
        fc.constant(null)
      );

      fc.assert(
        fc.property(
          studentIdArb,
          evaluationIdsArb,
          fc.array(gradeValueArb, { minLength: 1, maxLength: 10 }),
          (studentId, evaluationIds, gradeValues) => {
            // Construir gradesMap con los valores generados
            const gradesMap = {};
            const usedEvalIds = evaluationIds.slice(0, gradeValues.length);

            for (let i = 0; i < usedEvalIds.length; i++) {
              const value = gradeValues[i];
              if (value !== null) {
                gradesMap[`${studentId}_${usedEvalIds[i]}`] = value;
              }
              // Si value es null, no lo ponemos en el mapa (simula celda vacía)
            }

            const result = calculateStudentAverage(gradesMap, studentId, evaluationIds);

            // Calcular el promedio esperado manualmente
            const nonNullValues = [];
            for (const evalId of evaluationIds) {
              const key = `${studentId}_${evalId}`;
              const entry = gradesMap[key];
              if (entry !== null && entry !== undefined) {
                const val = typeof entry === 'object' ? entry.valor : entry;
                if (val !== null && val !== undefined) {
                  nonNullValues.push(val);
                }
              }
            }

            if (nonNullValues.length === 0) {
              // Si no hay calificaciones, debe retornar null
              expect(result).toBeNull();
            } else {
              // El promedio debe ser la media aritmética
              const expectedAvg = nonNullValues.reduce((a, b) => a + b, 0) / nonNullValues.length;
              expect(result).toBeCloseTo(expectedAvg, 10);
            }
          }
        ),
        { numRuns: 100 }
      );
    });
  });
});
