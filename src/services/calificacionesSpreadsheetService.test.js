import { describe, it, expect, beforeEach, vi } from 'vitest';
import * as fc from 'fast-check';
import {
  getColorForValue,
  isValidGradeValue,
  sortEvaluationsByFecha,
  sortStudentsByNombre,
  sortEvaluationsByCompleteness,
  filterEvaluationsByPeriodo,
  sortStudentsByNumLista,
  getAccessibilityIndicator,
  getFilteredSpreadsheetData,
  getUmbralesColor,
  saveOrUpdateGrade,
  isEvaluationComplete
} from './calificacionesSpreadsheetService.js';

// ─── In-memory stores for mocking Dexie ─────────────────────────────────────────

let estudiantesStore = [];
let temasStore = [];
let evaluacionesStore = [];
let calificacionesStore = [];
let configuracionStore = [];

vi.mock('../data/db.js', () => {
  return {
    db: {
      estudiantes: {
        where: vi.fn((field) => ({
          equals: vi.fn((val) => ({
            and: vi.fn((predicate) => ({
              toArray: vi.fn(async () =>
                estudiantesStore.filter(s => s[field] === val).filter(predicate)
              )
            }))
          }))
        }))
      },
      temas: {
        where: vi.fn((field) => ({
          equals: vi.fn((val) => ({
            and: vi.fn((predicate) => ({
              toArray: vi.fn(async () =>
                temasStore.filter(t => t[field] === val).filter(predicate)
              )
            })),
            toArray: vi.fn(async () =>
              temasStore.filter(t => t[field] === val)
            )
          }))
        }))
      },
      evaluaciones: {
        where: vi.fn((field) => ({
          equals: vi.fn((val) => ({
            toArray: vi.fn(async () =>
              evaluacionesStore.filter(e => e[field] === val)
            )
          })),
          anyOf: vi.fn((vals) => ({
            toArray: vi.fn(async () =>
              evaluacionesStore.filter(e => vals.includes(e[field]))
            )
          }))
        }))
      },
      calificaciones: {
        where: vi.fn((field) => {
          if (field === '[evaluacionId+estudianteId]') {
            return {
              equals: vi.fn((val) => ({
                first: vi.fn(async () =>
                  calificacionesStore.find(
                    c => c.evaluacionId === val[0] && c.estudianteId === val[1]
                  ) || undefined
                )
              }))
            };
          }
          return {
            equals: vi.fn((val) => ({
              count: vi.fn(async () =>
                calificacionesStore.filter(c => c[field] === val).length
              ),
              and: vi.fn((predicate) => ({
                toArray: vi.fn(async () =>
                  calificacionesStore.filter(c => c[field] === val).filter(predicate)
                )
              }))
            })),
            anyOf: vi.fn((vals) => ({
              and: vi.fn((predicate) => ({
                toArray: vi.fn(async () =>
                  calificacionesStore.filter(c => vals.includes(c[field])).filter(predicate)
                )
              }))
            }))
          };
        }),
        add: vi.fn(async (item) => {
          calificacionesStore.push(item);
          return item.id;
        }),
        update: vi.fn(async (id, changes) => {
          const idx = calificacionesStore.findIndex(c => c.id === id);
          if (idx >= 0) calificacionesStore[idx] = { ...calificacionesStore[idx], ...changes };
        })
      },
      configuracion: {
        get: vi.fn(async (clave) =>
          configuracionStore.find(c => c.clave === clave) || undefined
        )
      }
    }
  };
});

// Mock crypto.randomUUID
vi.stubGlobal('crypto', { randomUUID: () => 'mock-uuid-123' });

describe('calificacionesSpreadsheetService', () => {
  beforeEach(() => {
    estudiantesStore = [];
    temasStore = [];
    evaluacionesStore = [];
    calificacionesStore = [];
    configuracionStore = [];
    vi.clearAllMocks();
  });

  // ─── Pure Functions ───────────────────────────────────────────────────────────

  describe('getColorForValue', () => {
    const umbrales = { verde: 8, amarillo: 6 };

    it('retorna "verde" cuando valor >= umbral verde', () => {
      expect(getColorForValue(8, umbrales)).toBe('verde');
      expect(getColorForValue(10, umbrales)).toBe('verde');
      expect(getColorForValue(9.5, umbrales)).toBe('verde');
    });

    it('retorna "amarillo" cuando valor >= umbral amarillo y < umbral verde', () => {
      expect(getColorForValue(6, umbrales)).toBe('amarillo');
      expect(getColorForValue(7.9, umbrales)).toBe('amarillo');
      expect(getColorForValue(7, umbrales)).toBe('amarillo');
    });

    it('retorna "rojo" cuando valor < umbral amarillo', () => {
      expect(getColorForValue(5.9, umbrales)).toBe('rojo');
      expect(getColorForValue(0, umbrales)).toBe('rojo');
      expect(getColorForValue(3, umbrales)).toBe('rojo');
    });

    it('retorna "neutro" cuando valor es null o undefined', () => {
      expect(getColorForValue(null, umbrales)).toBe('neutro');
      expect(getColorForValue(undefined, umbrales)).toBe('neutro');
    });
  });

  describe('isValidGradeValue', () => {
    it('acepta valores válidos en el rango [0, 10]', () => {
      expect(isValidGradeValue(0)).toBe(true);
      expect(isValidGradeValue(5)).toBe(true);
      expect(isValidGradeValue(10)).toBe(true);
      expect(isValidGradeValue(7.5)).toBe(true);
      expect(isValidGradeValue(9.9)).toBe(true);
      expect(isValidGradeValue(0.1)).toBe(true);
    });

    it('rechaza valores fuera del rango', () => {
      expect(isValidGradeValue(-0.1)).toBe(false);
      expect(isValidGradeValue(10.1)).toBe(false);
      expect(isValidGradeValue(-1)).toBe(false);
      expect(isValidGradeValue(11)).toBe(false);
    });

    it('rechaza valores que no son múltiplo de 0.1', () => {
      expect(isValidGradeValue(5.15)).toBe(false);
      expect(isValidGradeValue(3.33)).toBe(false);
      expect(isValidGradeValue(7.777)).toBe(false);
    });

    it('rechaza valores no numéricos', () => {
      expect(isValidGradeValue('5')).toBe(false);
      expect(isValidGradeValue(null)).toBe(false);
      expect(isValidGradeValue(undefined)).toBe(false);
      expect(isValidGradeValue(NaN)).toBe(false);
    });
  });

  describe('sortEvaluationsByFecha', () => {
    const evaluations = [
      { id: '1', fecha: '2024-03-15' },
      { id: '2', fecha: '2024-01-10' },
      { id: '3', fecha: '2024-06-20' }
    ];

    it('ordena ascendente (más antigua primero)', () => {
      const sorted = sortEvaluationsByFecha(evaluations, 'asc');
      expect(sorted[0].fecha).toBe('2024-01-10');
      expect(sorted[1].fecha).toBe('2024-03-15');
      expect(sorted[2].fecha).toBe('2024-06-20');
    });

    it('ordena descendente (más reciente primero)', () => {
      const sorted = sortEvaluationsByFecha(evaluations, 'desc');
      expect(sorted[0].fecha).toBe('2024-06-20');
      expect(sorted[1].fecha).toBe('2024-03-15');
      expect(sorted[2].fecha).toBe('2024-01-10');
    });

    it('no muta el array original', () => {
      const original = [...evaluations];
      sortEvaluationsByFecha(evaluations, 'asc');
      expect(evaluations).toEqual(original);
    });
  });

  describe('sortStudentsByNombre', () => {
    const students = [
      { id: '1', nombreCompleto: 'Carlos García' },
      { id: '2', nombreCompleto: 'Ana López' },
      { id: '3', nombreCompleto: 'Beatriz Martínez' }
    ];

    it('ordena ascendente (A-Z)', () => {
      const sorted = sortStudentsByNombre(students, 'asc');
      expect(sorted[0].nombreCompleto).toBe('Ana López');
      expect(sorted[1].nombreCompleto).toBe('Beatriz Martínez');
      expect(sorted[2].nombreCompleto).toBe('Carlos García');
    });

    it('ordena descendente (Z-A)', () => {
      const sorted = sortStudentsByNombre(students, 'desc');
      expect(sorted[0].nombreCompleto).toBe('Carlos García');
      expect(sorted[1].nombreCompleto).toBe('Beatriz Martínez');
      expect(sorted[2].nombreCompleto).toBe('Ana López');
    });

    it('no muta el array original', () => {
      const original = [...students];
      sortStudentsByNombre(students, 'asc');
      expect(students).toEqual(original);
    });
  });

  describe('sortEvaluationsByCompleteness', () => {
    const evaluations = [
      { id: 'eval-1' },
      { id: 'eval-2' },
      { id: 'eval-3' }
    ];
    const gradesCountMap = { 'eval-1': 5, 'eval-2': 10, 'eval-3': 2 };
    const totalStudents = 10;

    it('ordena desc (finalizadas primero)', () => {
      const sorted = sortEvaluationsByCompleteness(evaluations, gradesCountMap, totalStudents, 'desc');
      expect(sorted[0].id).toBe('eval-2');
      expect(sorted[1].id).toBe('eval-1');
      expect(sorted[2].id).toBe('eval-3');
    });

    it('ordena asc (pendientes primero)', () => {
      const sorted = sortEvaluationsByCompleteness(evaluations, gradesCountMap, totalStudents, 'asc');
      expect(sorted[0].id).toBe('eval-3');
      expect(sorted[1].id).toBe('eval-1');
      expect(sorted[2].id).toBe('eval-2');
    });

    it('no muta el array original', () => {
      const original = [...evaluations];
      sortEvaluationsByCompleteness(evaluations, gradesCountMap, totalStudents, 'desc');
      expect(evaluations).toEqual(original);
    });
  });

  // ─── Async Functions ──────────────────────────────────────────────────────────

  describe('getFilteredSpreadsheetData', () => {
    it('retorna datos vacíos si no se pasa grupoId', async () => {
      const result = await getFilteredSpreadsheetData({});
      expect(result).toEqual({ students: [], evaluations: [], gradesMap: {} });
    });

    it('retorna estudiantes activos del grupo', async () => {
      estudiantesStore = [
        { id: 's1', grupoId: 'g1', nombreCompleto: 'Ana', activo: true },
        { id: 's2', grupoId: 'g1', nombreCompleto: 'Carlos', activo: false },
        { id: 's3', grupoId: 'g2', nombreCompleto: 'Beto', activo: true }
      ];
      temasStore = [];

      const result = await getFilteredSpreadsheetData({ grupoId: 'g1' });
      expect(result.students).toHaveLength(1);
      expect(result.students[0].id).toBe('s1');
    });

    it('filtra evaluaciones por temaId directo', async () => {
      estudiantesStore = [
        { id: 's1', grupoId: 'g1', nombreCompleto: 'Ana', activo: true }
      ];
      temasStore = [
        { id: 't1', grupoId: 'g1', asignaturaId: 'a1', nombre: 'Tema 1' }
      ];
      evaluacionesStore = [
        { id: 'e1', temaId: 't1', nombre: 'Examen 1', fecha: '2024-01-10' },
        { id: 'e2', temaId: 't2', nombre: 'Examen 2', fecha: '2024-02-15' }
      ];

      const result = await getFilteredSpreadsheetData({ grupoId: 'g1', temaId: 't1' });
      expect(result.evaluations).toHaveLength(1);
      expect(result.evaluations[0].id).toBe('e1');
    });

    it('construye el gradesMap con clave estudianteId_evaluacionId', async () => {
      estudiantesStore = [
        { id: 's1', grupoId: 'g1', nombreCompleto: 'Ana', activo: true }
      ];
      temasStore = [
        { id: 't1', grupoId: 'g1', asignaturaId: 'a1', nombre: 'Tema 1' }
      ];
      evaluacionesStore = [
        { id: 'e1', temaId: 't1', nombre: 'Examen 1', fecha: '2024-01-10' }
      ];
      calificacionesStore = [
        { id: 'c1', estudianteId: 's1', evaluacionId: 'e1', temaId: 't1', valor: 9 }
      ];

      const result = await getFilteredSpreadsheetData({ grupoId: 'g1' });
      expect(result.gradesMap['s1_e1']).toBeDefined();
      expect(result.gradesMap['s1_e1'].valor).toBe(9);
    });
  });

  describe('getUmbralesColor', () => {
    it('retorna valores por defecto cuando no hay configuración', async () => {
      const result = await getUmbralesColor();
      expect(result).toEqual({ verde: 8, amarillo: 6 });
    });

    it('retorna valores configurados', async () => {
      configuracionStore = [
        { clave: 'umbral_verde', valor: '9' },
        { clave: 'umbral_amarillo', valor: '7' }
      ];
      const result = await getUmbralesColor();
      expect(result).toEqual({ verde: 9, amarillo: 7 });
    });

    it('usa default si solo falta uno', async () => {
      configuracionStore = [
        { clave: 'umbral_verde', valor: '9' }
      ];
      const result = await getUmbralesColor();
      expect(result).toEqual({ verde: 9, amarillo: 6 });
    });
  });

  describe('saveOrUpdateGrade', () => {
    it('crea un nuevo registro cuando no existe', async () => {
      const result = await saveOrUpdateGrade({
        estudianteId: 's1',
        evaluacionId: 'e1',
        temaId: 't1',
        valor: 8.5
      });

      expect(result.isNew).toBe(true);
      expect(result.id).toBe('mock-uuid-123');
      expect(calificacionesStore).toHaveLength(1);
      expect(calificacionesStore[0].valor).toBe(8.5);
    });

    it('actualiza un registro existente', async () => {
      calificacionesStore = [
        { id: 'existing-1', estudianteId: 's1', evaluacionId: 'e1', temaId: 't1', valor: 7 }
      ];

      const result = await saveOrUpdateGrade({
        estudianteId: 's1',
        evaluacionId: 'e1',
        temaId: 't1',
        valor: 9
      });

      expect(result.isNew).toBe(false);
      expect(result.id).toBe('existing-1');
    });
  });

  describe('isEvaluationComplete', () => {
    it('retorna true cuando totalStudents es 0', async () => {
      const result = await isEvaluationComplete('e1', 0);
      expect(result).toBe(true);
    });

    it('retorna true cuando todas las calificaciones están registradas', async () => {
      calificacionesStore = [
        { id: 'c1', evaluacionId: 'e1', estudianteId: 's1', valor: 8 },
        { id: 'c2', evaluacionId: 'e1', estudianteId: 's2', valor: 7 },
        { id: 'c3', evaluacionId: 'e1', estudianteId: 's3', valor: 9 }
      ];
      const result = await isEvaluationComplete('e1', 3);
      expect(result).toBe(true);
    });

    it('retorna false cuando faltan calificaciones', async () => {
      calificacionesStore = [
        { id: 'c1', evaluacionId: 'e1', estudianteId: 's1', valor: 8 }
      ];
      const result = await isEvaluationComplete('e1', 3);
      expect(result).toBe(false);
    });
  });

  // ─── filterEvaluationsByPeriodo ─────────────────────────────────────────────────

  describe('filterEvaluationsByPeriodo', () => {
    const evaluations = [
      { id: 'e1', nombre: 'Examen 1', periodoId: 'p1' },
      { id: 'e2', nombre: 'Examen 2', periodoId: 'p2' },
      { id: 'e3', nombre: 'Examen 3', periodoId: 'p1' },
      { id: 'e4', nombre: 'Examen 4', periodoId: 'p3' }
    ];

    it('retorna solo evaluaciones del periodo seleccionado', () => {
      const result = filterEvaluationsByPeriodo(evaluations, 'p1');
      expect(result).toHaveLength(2);
      expect(result.every(e => e.periodoId === 'p1')).toBe(true);
    });

    it('retorna todas las evaluaciones cuando periodoId es null', () => {
      const result = filterEvaluationsByPeriodo(evaluations, null);
      expect(result).toHaveLength(4);
    });

    it('retorna todas las evaluaciones cuando periodoId es undefined', () => {
      const result = filterEvaluationsByPeriodo(evaluations, undefined);
      expect(result).toHaveLength(4);
    });

    it('retorna todas las evaluaciones cuando periodoId es cadena vacía', () => {
      const result = filterEvaluationsByPeriodo(evaluations, '');
      expect(result).toHaveLength(4);
    });

    it('retorna array vacío si ninguna evaluación coincide', () => {
      const result = filterEvaluationsByPeriodo(evaluations, 'inexistente');
      expect(result).toHaveLength(0);
    });

    // Feature: integracion-modulos-ux, Property 1: Period filter correctness
    it('Property 1: Period filter correctness', () => {
      /** Validates: Requirements 1.2, 1.3 */
      const evaluationArb = fc.record({
        id: fc.uuid(),
        nombre: fc.string({ minLength: 1, maxLength: 50 }),
        periodoId: fc.oneof(
          fc.constantFrom('p1', 'p2', 'p3', 'p4'),
          fc.constant(null)
        )
      });

      const periodoIdArb = fc.oneof(
        fc.constantFrom('p1', 'p2', 'p3', 'p4'),
        fc.constant(null),
        fc.constant(undefined),
        fc.constant('')
      );

      fc.assert(
        fc.property(
          fc.array(evaluationArb, { minLength: 0, maxLength: 30 }),
          periodoIdArb,
          (evaluations, periodoId) => {
            const result = filterEvaluationsByPeriodo(evaluations, periodoId);

            if (!periodoId) {
              // Cuando periodoId es vacío/null/undefined, retorna todas sin filtrar
              expect(result).toEqual(evaluations);
            } else {
              // Todas las evaluaciones retornadas deben tener el periodoId seleccionado
              expect(result.every(e => e.periodoId === periodoId)).toBe(true);
              // El resultado debe contener exactamente las evaluaciones con ese periodoId
              const expected = evaluations.filter(e => e.periodoId === periodoId);
              expect(result).toEqual(expected);
            }
          }
        ),
        { numRuns: 100 }
      );
    });
  });

  // ─── sortStudentsByNumLista ─────────────────────────────────────────────────────

  describe('sortStudentsByNumLista', () => {
    const students = [
      { id: 's1', nombreCompleto: 'Ana', numLista: 3 },
      { id: 's2', nombreCompleto: 'Carlos', numLista: 1 },
      { id: 's3', nombreCompleto: 'Beto', numLista: null },
      { id: 's4', nombreCompleto: 'Diana', numLista: 2 }
    ];

    it('ordena ascendente con nulls al final', () => {
      const sorted = sortStudentsByNumLista(students, 'asc');
      expect(sorted[0].numLista).toBe(1);
      expect(sorted[1].numLista).toBe(2);
      expect(sorted[2].numLista).toBe(3);
      expect(sorted[3].numLista).toBe(null);
    });

    it('ordena descendente con nulls al final', () => {
      const sorted = sortStudentsByNumLista(students, 'desc');
      expect(sorted[0].numLista).toBe(3);
      expect(sorted[1].numLista).toBe(2);
      expect(sorted[2].numLista).toBe(1);
      expect(sorted[3].numLista).toBe(null);
    });

    it('no muta el array original', () => {
      const original = [...students];
      sortStudentsByNumLista(students, 'asc');
      expect(students).toEqual(original);
    });

    it('maneja array con todos los numLista nulos', () => {
      const allNull = [
        { id: 's1', numLista: null },
        { id: 's2', numLista: null }
      ];
      const sorted = sortStudentsByNumLista(allNull, 'asc');
      expect(sorted).toHaveLength(2);
    });

    // Feature: integracion-modulos-ux, Property 5: Sort by numLista with nulls-last
    it('Property 5: Sort by numLista with nulls-last', () => {
      /** Validates: Requirements 5.3, 5.4 */
      const studentArb = fc.record({
        id: fc.uuid(),
        nombreCompleto: fc.string({ minLength: 2, maxLength: 80 }),
        numLista: fc.oneof(fc.integer({ min: 1, max: 60 }), fc.constant(null))
      });

      fc.assert(
        fc.property(
          fc.array(studentArb, { minLength: 0, maxLength: 30 }),
          (students) => {
            const sorted = sortStudentsByNumLista(students, 'asc');

            // (a) Todos los estudiantes con numLista no-null deben aparecer antes que los null
            const withNumLista = sorted.filter(s => s.numLista !== null);
            const withoutNumLista = sorted.filter(s => s.numLista === null);

            // Los que tienen numLista deben estar todos al inicio
            const firstNullIndex = sorted.findIndex(s => s.numLista === null);
            if (firstNullIndex !== -1) {
              // Ningún estudiante con numLista después del primer null
              for (let i = firstNullIndex; i < sorted.length; i++) {
                expect(sorted[i].numLista).toBe(null);
              }
            }

            // (b) Estudiantes con numLista no-null están en orden ascendente
            for (let i = 1; i < withNumLista.length; i++) {
              expect(withNumLista[i].numLista).toBeGreaterThanOrEqual(withNumLista[i - 1].numLista);
            }

            // La longitud se preserva
            expect(sorted.length).toBe(students.length);
          }
        ),
        { numRuns: 100 }
      );
    });
  });

  // ─── getAccessibilityIndicator ──────────────────────────────────────────────────

  describe('getAccessibilityIndicator', () => {
    it('retorna icono ✓ y label dominio para verde', () => {
      const result = getAccessibilityIndicator('verde');
      expect(result).toEqual({ icon: '✓', label: 'dominio' });
    });

    it('retorna icono — y label en desarrollo para amarillo', () => {
      const result = getAccessibilityIndicator('amarillo');
      expect(result).toEqual({ icon: '—', label: 'en desarrollo' });
    });

    it('retorna icono ▼ y label requiere apoyo para rojo', () => {
      const result = getAccessibilityIndicator('rojo');
      expect(result).toEqual({ icon: '▼', label: 'requiere apoyo' });
    });

    it('retorna icon null y label vacío para neutro', () => {
      const result = getAccessibilityIndicator('neutro');
      expect(result).toEqual({ icon: null, label: '' });
    });

    it('retorna icon null y label vacío para valores desconocidos', () => {
      const result = getAccessibilityIndicator('morado');
      expect(result).toEqual({ icon: null, label: '' });
    });

    // Feature: integracion-modulos-ux, Property 8: Accessibility icon and aria-label consistency
    it('Property 8: Accessibility icon and aria-label consistency', () => {
      /** Validates: Requirements 9.1, 9.4 */
      const umbralesArb = fc.tuple(
        fc.integer({ min: 1, max: 10 }),
        fc.integer({ min: 0, max: 9 })
      ).filter(([v, a]) => v > a)
       .map(([v, a]) => ({ verde: v, amarillo: a }));

      const gradeValueArb = fc.oneof(
        fc.integer({ min: 0, max: 10 }),
        fc.constant(null)
      );

      fc.assert(
        fc.property(
          gradeValueArb,
          umbralesArb,
          (value, umbrales) => {
            const color = getColorForValue(value, umbrales);
            const indicator = getAccessibilityIndicator(color);

            if (color === 'verde') {
              expect(indicator.icon).toBe('✓');
              expect(indicator.label).toBe('dominio');
            } else if (color === 'amarillo') {
              expect(indicator.icon).toBe('—');
              expect(indicator.label).toBe('en desarrollo');
            } else if (color === 'rojo') {
              expect(indicator.icon).toBe('▼');
              expect(indicator.label).toBe('requiere apoyo');
            } else {
              // neutro (null values)
              expect(indicator.icon).toBe(null);
              expect(indicator.label).toBe('');
            }
          }
        ),
        { numRuns: 100 }
      );
    });
  });
});
