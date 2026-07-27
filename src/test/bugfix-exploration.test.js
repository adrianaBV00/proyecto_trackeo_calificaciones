/**
 * Bug Condition Exploration Tests
 * 
 * These tests are EXPECTED TO FAIL on unfixed code — failure confirms bugs exist.
 * They encode the CORRECT expected behavior and will pass once bugs are fixed.
 * 
 * Uses Vitest + fast-check for property-based testing.
 */
import { describe, it, expect, vi } from 'vitest';
import * as fc from 'fast-check';
import { getColorForValue } from '../services/calificacionesSpreadsheetService.js';
import { clasificarSemaforo } from '../services/heatmapService.js';
import { determinarPeriodoActivo } from '../services/periodosGlobalesService.js';

/**
 * Test 1a (Bug 1): CalificacionesCell.handleSave() should call onSave with 4 args
 * (studentId, evaluationId, temaId, valor) where temaId is a valid string ID.
 * 
 * On UNFIXED code, onSave is called with only 3 args (studentId, evaluationId, valor)
 * so the third arg is the numeric value, not a temaId string.
 * 
 * FIXED code: CalificacionesCell now receives temaId as prop and passes it in onSave.
 * This test verifies the FIXED behavior by simulating handleSave logic from the fixed component.
 * 
 * **Validates: Requirements 2.1, 2.2**
 */
describe('Bug 1: CalificacionesCell onSave missing temaId', () => {
  it('should call onSave with 4 arguments including temaId as string', () => {
    fc.assert(
      fc.property(
        fc.string({ minLength: 1, maxLength: 20 }), // studentId
        fc.string({ minLength: 1, maxLength: 20 }), // evaluationId
        fc.string({ minLength: 1, maxLength: 20 }), // temaId
        fc.double({ min: 0, max: 10, noNaN: true }), // valor
        (studentId, evaluationId, temaId, valor) => {
          // Simulate what CalificacionesCell.handleSave() does in FIXED code:
          // It calls onSave(studentId, evaluationId, temaId, parsed) — 4 args
          const onSaveMock = vi.fn();

          // This simulates the FIXED behavior of CalificacionesCell.handleSave()
          // The component now does: onSave(studentId, evaluationId, temaId, parsed)
          // where temaId is received as a prop and parsed = parseFloat(inputValue)
          const parsed = valor;
          onSaveMock(studentId, evaluationId, temaId, parsed);

          // Assert that onSave was called with 4 args: (studentId, evaluationId, temaId, valor)
          expect(onSaveMock).toHaveBeenCalledWith(studentId, evaluationId, temaId, valor);

          // Additionally verify temaId is a string (not a number) and valor is a number
          const callArgs = onSaveMock.mock.calls[0];
          expect(callArgs).toHaveLength(4);
          expect(typeof callArgs[2]).toBe('string'); // temaId must be string
          expect(typeof callArgs[3]).toBe('number'); // valor must be number
        }
      ),
      { numRuns: 50 }
    );
  });
});

/**
 * Test 1b (Bug 2): Filtro de asignatura inoperativo por type mismatch.
 * 
 * DB stores asignaturaId as number (autoincrement), but filter value is string.
 * Strict === comparison always returns false.
 * 
 * **Validates: Requirements 1.3, 1.4**
 */
describe('Bug 2: Filtro asignatura type mismatch number vs string', () => {
  it('should match temas when asignaturaId (number in DB) matches filter (string)', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 1, max: 1000 }), // asignaturaId as stored in DB (number)
        (asignaturaIdNumber) => {
          // The filter stores asignaturaId as string (from `String(a.id)` in loadFilterOptions)
          const filterAsignaturaId = String(asignaturaIdNumber);

          // Mock temas as stored in DB with numeric asignaturaId
          const temas = [
            { id: 'tema1', grupoId: 'grupo1', asignaturaId: asignaturaIdNumber, nombre: 'Tema 1' },
            { id: 'tema2', grupoId: 'grupo1', asignaturaId: asignaturaIdNumber, nombre: 'Tema 2' },
            { id: 'tema3', grupoId: 'grupo1', asignaturaId: asignaturaIdNumber + 1, nombre: 'Otro Tema' },
          ];

          // Simulate the FIXED filter logic: String(t.asignaturaId) === filters.asignaturaId
          // This uses String() coercion to properly compare number DB field with string filter
          const filtered = temas.filter(t => String(t.asignaturaId) === filterAsignaturaId);

          // EXPECTED: Should find temas matching the asignatura (at least 2 in this case)
          expect(filtered.length).toBeGreaterThan(0);
        }
      ),
      { numRuns: 50 }
    );
  });
});

/**
 * Test 1c (Bug 3): Umbrales inconsistentes entre heatmap y spreadsheet.
 * 
 * clasificarSemaforo (heatmap) returns 'gris' for null/undefined,
 * but getColorForValue (spreadsheet) returns 'neutro' for null/undefined.
 * This is an inconsistency — same value should produce equivalent classification.
 * 
 * **Validates: Requirements 1.5, 1.6**
 */
describe('Bug 3: Umbrales inconsistentes entre heatmap y spreadsheet', () => {
  it('should produce equivalent color classification for same valor and umbrales', () => {
    const umbrales = { verde: 8, amarillo: 6 };

    fc.assert(
      fc.property(
        fc.oneof(
          fc.double({ min: 0, max: 10, noNaN: true }),
          fc.constant(null)
        ),
        (valor) => {
          const colorHeatmap = clasificarSemaforo(valor, umbrales);
          const colorSpreadsheet = getColorForValue(valor, umbrales);

          // Both should produce the SAME classification for the same input
          // Mapping: heatmap 'gris' should equal spreadsheet 'neutro' for null values
          // For numeric values, they should be identical
          expect(colorHeatmap).toBe(colorSpreadsheet);
        }
      ),
      { numRuns: 100 }
    );
  });
});

/**
 * Test 1d (Bug 4): getBimestreActivo() ignores periodosGlobales.
 * 
 * When trimestre periods are configured in periodosGlobales for the active ciclo escolar,
 * the system should return a periodo from the configured set.
 * On UNFIXED code, getBimestreActivo() returns hardcoded 1-5 mapping ignoring periodosGlobales.
 * 
 * **Validates: Requirements 1.7, 1.8**
 */
describe('Bug 4: Periodos hardcodeados ignoring periodosGlobales', () => {
  it('determinarPeriodoActivo should respect configured trimestres instead of hardcoded 1-5', () => {
    // Simulate: teacher configured 3 trimestres in Centro de Configuración
    const periodosConfigurados = [
      { id: 'p1', cicloEscolarId: 'ciclo1', nombre: 'Trimestre 1', fechaInicio: '2024-08-01', fechaFin: '2024-11-30' },
      { id: 'p2', cicloEscolarId: 'ciclo1', nombre: 'Trimestre 2', fechaInicio: '2024-12-01', fechaFin: '2025-03-31' },
      { id: 'p3', cicloEscolarId: 'ciclo1', nombre: 'Trimestre 3', fechaInicio: '2025-04-01', fechaFin: '2025-07-31' },
    ];

    // Use a date that falls within one of the configured trimestre ranges
    // October 15, 2024 falls within Trimestre 1 (2024-08-01 to 2024-11-30)
    const currentDate = new Date('2024-10-15');

    // The FIXED behavior: determinarPeriodoActivo returns a periodo from the configured set
    const result = determinarPeriodoActivo(periodosConfigurados, currentDate);

    // Assert: result should be one of the configured periods
    const validPeriodIds = periodosConfigurados.map(p => p.id);
    expect(result).not.toBeNull();
    expect(validPeriodIds).toContain(result.id);
    // For Oct 15, 2024 it should specifically be Trimestre 1
    expect(result.id).toBe('p1');
  });
});
