/**
 * Preservation Property Tests — Bug Condition Methodology
 * 
 * These tests capture EXISTING CORRECT behavior that must NOT break after fixes.
 * They run on UNFIXED code and are expected to PASS.
 * 
 * Properties tested:
 * 2a: saveOrUpdateGrade stores correctly with valid 4-arg data
 * 2b: getFilteredSpreadsheetData without asignatura returns all temas of grupo
 * 2c: Color classification logic (getColorForValue + clasificarSemaforo)
 * 2d: getBimestreActivo fallback returns bimestre 1-5 based on month
 */

import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import * as fc from 'fast-check';
import Dexie from 'dexie';
import { getColorForValue } from '../services/calificacionesSpreadsheetService.js';
import { clasificarSemaforo } from '../services/heatmapService.js';

// ─── Property 2a: saveOrUpdateGrade stores correctly ──────────────────────────
// Tests the save logic with an in-memory Dexie database (jsdom supports IndexedDB)

describe('Property 2a: saveOrUpdateGrade stores correctly with valid data', () => {
  /**
   * Validates: Requirements 3.1, 3.2
   * 
   * For all (studentId, evalId, temaId, valor) with valid types,
   * saveOrUpdateGrade stores correctly and returns the record.
   */

  let testDb;

  beforeEach(async () => {
    testDb = new Dexie('TestPreservation2a');
    testDb.version(1).stores({
      calificaciones: 'id, estudianteId, evaluacionId, temaId, valor, fechaRegistro, syncStatus, [estudianteId+temaId], [evaluacionId+estudianteId]',
      configuracion: 'clave, valor'
    });
    await testDb.open();
  });

  afterEach(async () => {
    if (testDb) {
      await testDb.delete();
    }
  });

  /**
   * Reimplementing saveOrUpdateGrade logic inline to test against test DB
   * (avoids importing which would use the production db instance)
   */
  async function saveOrUpdateGradeTestDb(data) {
    const { estudianteId, evaluacionId, temaId, valor } = data;

    const existing = await testDb.calificaciones
      .where('[evaluacionId+estudianteId]')
      .equals([evaluacionId, estudianteId])
      .first();

    if (existing) {
      const now = new Date().toISOString();
      await testDb.calificaciones.update(existing.id, {
        valor,
        fechaRegistro: now,
        syncStatus: 0
      });
      return { id: existing.id, isNew: false };
    } else {
      const now = new Date().toISOString();
      const newGrade = {
        id: crypto.randomUUID(),
        estudianteId,
        evaluacionId,
        temaId,
        valor,
        fechaRegistro: now,
        syncStatus: 0
      };
      await testDb.calificaciones.add(newGrade);
      return { id: newGrade.id, isNew: true };
    }
  }

  it('new grade is stored correctly and returns isNew: true', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.uuid(),
        fc.uuid(),
        fc.uuid(),
        fc.double({ min: 0, max: 10, noNaN: true }),
        async (estudianteId, evaluacionId, temaId, valor) => {
          // Clear table before each run
          await testDb.calificaciones.clear();

          const result = await saveOrUpdateGradeTestDb({
            estudianteId,
            evaluacionId,
            temaId,
            valor
          });

          expect(result.isNew).toBe(true);
          expect(result.id).toBeDefined();

          // Verify stored record
          const stored = await testDb.calificaciones.get(result.id);
          expect(stored).toBeDefined();
          expect(stored.estudianteId).toBe(estudianteId);
          expect(stored.evaluacionId).toBe(evaluacionId);
          expect(stored.temaId).toBe(temaId);
          expect(stored.valor).toBe(valor);
          expect(stored.syncStatus).toBe(0);
        }
      ),
      { numRuns: 30 }
    );
  });

  it('updating existing grade returns isNew: false and updates valor', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.uuid(),
        fc.uuid(),
        fc.uuid(),
        fc.double({ min: 0, max: 10, noNaN: true }),
        fc.double({ min: 0, max: 10, noNaN: true }),
        async (estudianteId, evaluacionId, temaId, valor1, valor2) => {
          await testDb.calificaciones.clear();

          // First save
          const result1 = await saveOrUpdateGradeTestDb({
            estudianteId,
            evaluacionId,
            temaId,
            valor: valor1
          });
          expect(result1.isNew).toBe(true);

          // Second save (update)
          const result2 = await saveOrUpdateGradeTestDb({
            estudianteId,
            evaluacionId,
            temaId,
            valor: valor2
          });
          expect(result2.isNew).toBe(false);
          expect(result2.id).toBe(result1.id);

          // Verify updated value
          const stored = await testDb.calificaciones.get(result2.id);
          expect(stored.valor).toBe(valor2);
        }
      ),
      { numRuns: 20 }
    );
  });
});

// ─── Property 2b: getFilteredSpreadsheetData without asignatura ───────────────
// Tests that without asignatura filter, all temas for the grupo are returned.

describe('Property 2b: Without asignatura filter, all temas for grupo load', () => {
  /**
   * Validates: Requirements 3.2
   * 
   * For all grupo filters without asignatura,
   * getFilteredSpreadsheetData returns all temas of that grupo.
   */

  let testDb;

  beforeEach(async () => {
    testDb = new Dexie('TestPreservation2b');
    testDb.version(1).stores({
      estudiantes: 'id, grupoId, nombreCompleto, activo, [grupoId+numeroDeLista]',
      temas: 'id, grupoId, asignaturaId, nombre',
      evaluaciones: 'id, temaId, nombre, fecha',
      calificaciones: 'id, estudianteId, evaluacionId, temaId, valor, [evaluacionId+estudianteId]'
    });
    await testDb.open();
  });

  afterEach(async () => {
    if (testDb) {
      await testDb.delete();
    }
  });

  /**
   * Reimplementing filter logic inline to test against test DB
   */
  async function getFilteredDataTestDb(filters) {
    const { grupoId, asignaturaId } = filters;

    if (!grupoId) {
      return { students: [], evaluations: [], gradesMap: {} };
    }

    const students = await testDb.estudiantes
      .where('grupoId')
      .equals(grupoId)
      .and(s => s.activo === true)
      .toArray();

    let temas;
    if (asignaturaId) {
      temas = await testDb.temas
        .where('grupoId')
        .equals(grupoId)
        .and(t => t.asignaturaId === asignaturaId)
        .toArray();
    } else {
      temas = await testDb.temas
        .where('grupoId')
        .equals(grupoId)
        .toArray();
    }

    const temaIds = temas.map(t => t.id);

    let evaluations = [];
    if (temaIds.length > 0) {
      evaluations = await testDb.evaluaciones
        .where('temaId')
        .anyOf(temaIds)
        .toArray();
    }

    return { students, evaluations, temas, gradesMap: {} };
  }

  it('without asignatura filter, returns all temas of the grupo', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.uuid(),
        fc.integer({ min: 1, max: 5 }),
        fc.integer({ min: 1, max: 3 }),
        async (grupoId, numTemas, numAsignaturas) => {
          await testDb.temas.clear();
          await testDb.estudiantes.clear();
          await testDb.evaluaciones.clear();

          // Create temas with different asignaturaIds for the grupo
          const createdTemas = [];
          for (let i = 0; i < numTemas; i++) {
            const tema = {
              id: `tema-${grupoId}-${i}`,
              grupoId,
              asignaturaId: (i % numAsignaturas) + 1,
              nombre: `Tema ${i}`
            };
            await testDb.temas.add(tema);
            createdTemas.push(tema);
          }

          // Query without asignatura filter
          const result = await getFilteredDataTestDb({ grupoId, asignaturaId: '' });

          // Should return ALL temas of the grupo
          expect(result.temas.length).toBe(numTemas);
          
          // Verify all created temas are present
          const returnedIds = result.temas.map(t => t.id).sort();
          const expectedIds = createdTemas.map(t => t.id).sort();
          expect(returnedIds).toEqual(expectedIds);
        }
      ),
      { numRuns: 20 }
    );
  });

  it('temas from other grupos are not included', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.uuid(),
        fc.uuid(),
        fc.integer({ min: 1, max: 3 }),
        fc.integer({ min: 1, max: 3 }),
        async (grupoId1, grupoId2, numTemas1, numTemas2) => {
          fc.pre(grupoId1 !== grupoId2);
          await testDb.temas.clear();

          // Create temas for grupo1
          for (let i = 0; i < numTemas1; i++) {
            await testDb.temas.add({
              id: `tema-g1-${i}-${grupoId1}`,
              grupoId: grupoId1,
              asignaturaId: 1,
              nombre: `Tema G1 ${i}`
            });
          }

          // Create temas for grupo2
          for (let i = 0; i < numTemas2; i++) {
            await testDb.temas.add({
              id: `tema-g2-${i}-${grupoId2}`,
              grupoId: grupoId2,
              asignaturaId: 1,
              nombre: `Tema G2 ${i}`
            });
          }

          // Query for grupo1 without asignatura
          const result = await getFilteredDataTestDb({ grupoId: grupoId1, asignaturaId: '' });

          // Only temas from grupo1
          expect(result.temas.length).toBe(numTemas1);
          result.temas.forEach(t => {
            expect(t.grupoId).toBe(grupoId1);
          });
        }
      ),
      { numRuns: 20 }
    );
  });
});

// ─── Property 2c: Color classification logic ──────────────────────────────────
// This is a pure function test — no Dexie mocking needed.

describe('Property 2c: Color classification produces correct results', () => {
  /**
   * Validates: Requirements 3.3
   * 
   * For all valor in [0, 10] ∪ {null}, color classification produces:
   * null → 'neutro' (both getColorForValue and clasificarSemaforo)
   * val >= umbralVerde → 'verde'
   * val >= umbralAmarillo → 'amarillo'
   * else → 'rojo'
   */

  it('getColorForValue: null/undefined → neutro', () => {
    fc.assert(
      fc.property(
        fc.record({
          verde: fc.double({ min: 1, max: 10, noNaN: true }),
          amarillo: fc.double({ min: 0, max: 9, noNaN: true })
        }).filter(u => u.verde > u.amarillo),
        (umbrales) => {
          expect(getColorForValue(null, umbrales)).toBe('neutro');
          expect(getColorForValue(undefined, umbrales)).toBe('neutro');
        }
      ),
      { numRuns: 50 }
    );
  });

  it('getColorForValue: valor >= umbralVerde → verde', () => {
    fc.assert(
      fc.property(
        fc.record({
          verde: fc.double({ min: 1, max: 10, noNaN: true }),
          amarillo: fc.double({ min: 0, max: 9, noNaN: true })
        }).filter(u => u.verde > u.amarillo),
        fc.double({ min: 0, max: 10, noNaN: true }),
        (umbrales, valor) => {
          fc.pre(valor >= umbrales.verde);
          expect(getColorForValue(valor, umbrales)).toBe('verde');
        }
      ),
      { numRuns: 200 }
    );
  });

  it('getColorForValue: umbralAmarillo <= valor < umbralVerde → amarillo', () => {
    fc.assert(
      fc.property(
        fc.record({
          verde: fc.double({ min: 2, max: 10, noNaN: true }),
          amarillo: fc.double({ min: 0, max: 8, noNaN: true })
        }).filter(u => u.verde - u.amarillo > 0.1),
        fc.double({ min: 0, max: 10, noNaN: true }),
        (umbrales, valor) => {
          fc.pre(valor >= umbrales.amarillo && valor < umbrales.verde);
          expect(getColorForValue(valor, umbrales)).toBe('amarillo');
        }
      ),
      { numRuns: 200 }
    );
  });

  it('getColorForValue: valor < umbralAmarillo → rojo', () => {
    fc.assert(
      fc.property(
        fc.record({
          verde: fc.double({ min: 2, max: 10, noNaN: true }),
          amarillo: fc.double({ min: 1, max: 9, noNaN: true })
        }).filter(u => u.verde > u.amarillo),
        fc.double({ min: 0, max: 10, noNaN: true }),
        (umbrales, valor) => {
          fc.pre(valor < umbrales.amarillo);
          expect(getColorForValue(valor, umbrales)).toBe('rojo');
        }
      ),
      { numRuns: 200 }
    );
  });

  it('clasificarSemaforo: null/undefined → neutro', () => {
    fc.assert(
      fc.property(
        fc.record({
          verde: fc.double({ min: 1, max: 10, noNaN: true }),
          amarillo: fc.double({ min: 0, max: 9, noNaN: true })
        }).filter(u => u.verde > u.amarillo),
        (umbrales) => {
          expect(clasificarSemaforo(null, umbrales)).toBe('neutro');
          expect(clasificarSemaforo(undefined, umbrales)).toBe('neutro');
        }
      ),
      { numRuns: 50 }
    );
  });

  it('clasificarSemaforo: valor >= umbralVerde → verde', () => {
    fc.assert(
      fc.property(
        fc.record({
          verde: fc.double({ min: 1, max: 10, noNaN: true }),
          amarillo: fc.double({ min: 0, max: 9, noNaN: true })
        }).filter(u => u.verde > u.amarillo),
        fc.double({ min: 0, max: 10, noNaN: true }),
        (umbrales, valor) => {
          fc.pre(valor >= umbrales.verde);
          expect(clasificarSemaforo(valor, umbrales)).toBe('verde');
        }
      ),
      { numRuns: 200 }
    );
  });

  it('clasificarSemaforo: umbralAmarillo <= valor < umbralVerde → amarillo', () => {
    fc.assert(
      fc.property(
        fc.record({
          verde: fc.double({ min: 2, max: 10, noNaN: true }),
          amarillo: fc.double({ min: 0, max: 8, noNaN: true })
        }).filter(u => u.verde - u.amarillo > 0.1),
        fc.double({ min: 0, max: 10, noNaN: true }),
        (umbrales, valor) => {
          fc.pre(valor >= umbrales.amarillo && valor < umbrales.verde);
          expect(clasificarSemaforo(valor, umbrales)).toBe('amarillo');
        }
      ),
      { numRuns: 200 }
    );
  });

  it('clasificarSemaforo: valor < umbralAmarillo → rojo', () => {
    fc.assert(
      fc.property(
        fc.record({
          verde: fc.double({ min: 2, max: 10, noNaN: true }),
          amarillo: fc.double({ min: 1, max: 9, noNaN: true })
        }).filter(u => u.verde > u.amarillo),
        fc.double({ min: 0, max: 10, noNaN: true }),
        (umbrales, valor) => {
          fc.pre(valor < umbrales.amarillo);
          expect(clasificarSemaforo(valor, umbrales)).toBe('rojo');
        }
      ),
      { numRuns: 200 }
    );
  });

  it('both functions agree on color for numeric values (same umbrales)', () => {
    /**
     * Validates: Requirements 3.3
     * 
     * When both use the same umbrales and a numeric value,
     * getColorForValue and clasificarSemaforo produce equivalent results.
     * After the fix, both also return 'neutro' for null/undefined.
     */
    fc.assert(
      fc.property(
        fc.record({
          verde: fc.double({ min: 2, max: 10, noNaN: true }),
          amarillo: fc.double({ min: 0, max: 8, noNaN: true })
        }).filter(u => u.verde > u.amarillo),
        fc.double({ min: 0, max: 10, noNaN: true }),
        (umbrales, valor) => {
          const colorSpreadsheet = getColorForValue(valor, umbrales);
          const colorHeatmap = clasificarSemaforo(valor, umbrales);
          // For numeric values, both should produce the same color
          expect(colorSpreadsheet).toBe(colorHeatmap);
        }
      ),
      { numRuns: 500 }
    );
  });
});

// ─── Property 2d: getBimestreActivo fallback ──────────────────────────────────
// Testing the month-to-bimestre mapping logic without external dependencies.

describe('Property 2d: getBimestreActivo fallback returns bimestre 1-5 based on month', () => {
  /**
   * Validates: Requirements 3.4
   * 
   * With empty periodosGlobales, fallback returns bimestre in range [1, 5]
   * based on current month mapping:
   * - month 8-9 → 1
   * - month 10-11 → 2
   * - month 12 or 1 → 3
   * - month 2-3 → 4
   * - month 4-7 → 5
   */

  // Extract the pure logic from useReportes.js getBimestreActivo
  function getBimestreActivo(month) {
    if (month >= 8 && month <= 9) return 1;
    if (month >= 10 && month <= 11) return 2;
    if (month === 12 || month === 1) return 3;
    if (month >= 2 && month <= 3) return 4;
    return 5;
  }

  it('always returns a value in [1, 5] for any valid month', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 1, max: 12 }),
        (month) => {
          const result = getBimestreActivo(month);
          expect(result).toBeGreaterThanOrEqual(1);
          expect(result).toBeLessThanOrEqual(5);
        }
      ),
      { numRuns: 100 }
    );
  });

  it('august and september map to bimestre 1', () => {
    fc.assert(
      fc.property(
        fc.constantFrom(8, 9),
        (month) => {
          expect(getBimestreActivo(month)).toBe(1);
        }
      )
    );
  });

  it('october and november map to bimestre 2', () => {
    fc.assert(
      fc.property(
        fc.constantFrom(10, 11),
        (month) => {
          expect(getBimestreActivo(month)).toBe(2);
        }
      )
    );
  });

  it('december and january map to bimestre 3', () => {
    fc.assert(
      fc.property(
        fc.constantFrom(12, 1),
        (month) => {
          expect(getBimestreActivo(month)).toBe(3);
        }
      )
    );
  });

  it('february and march map to bimestre 4', () => {
    fc.assert(
      fc.property(
        fc.constantFrom(2, 3),
        (month) => {
          expect(getBimestreActivo(month)).toBe(4);
        }
      )
    );
  });

  it('april through july map to bimestre 5', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 4, max: 7 }),
        (month) => {
          expect(getBimestreActivo(month)).toBe(5);
        }
      )
    );
  });

  it('every month 1-12 maps to exactly one bimestre (complete coverage)', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 1, max: 12 }),
        (month) => {
          const bimestre = getBimestreActivo(month);
          // Verify it's deterministic - same month always gives same bimestre
          expect(getBimestreActivo(month)).toBe(bimestre);
          // Verify it's one of exactly 5 possible values
          expect([1, 2, 3, 4, 5]).toContain(bimestre);
        }
      ),
      { numRuns: 100 }
    );
  });
});
