import { describe, it, expect } from 'vitest';
import * as fc from 'fast-check';
import { buildSpreadsheetLink, parseSpreadsheetParams } from './deepLinkService.js';

describe('deepLinkService', () => {
  describe('buildSpreadsheetLink', () => {
    it('genera path base sin params cuando filters está vacío', () => {
      expect(buildSpreadsheetLink({})).toBe('/calificaciones');
    });

    it('incluye solo params con valor no vacío', () => {
      const result = buildSpreadsheetLink({ grupoId: 'g1', asignaturaId: '', periodoId: 'p1' });
      expect(result).toContain('grupoId=g1');
      expect(result).toContain('periodoId=p1');
      expect(result).not.toContain('asignaturaId');
    });

    it('excluye params con valor null o undefined', () => {
      const result = buildSpreadsheetLink({ grupoId: null, asignaturaId: undefined, periodoId: 'p1' });
      expect(result).not.toContain('grupoId');
      expect(result).not.toContain('asignaturaId');
      expect(result).toContain('periodoId=p1');
    });

    it('genera path con todos los params cuando todos tienen valor', () => {
      const result = buildSpreadsheetLink({ grupoId: 'g1', asignaturaId: 'a1', periodoId: 'p1' });
      expect(result).toBe('/calificaciones?grupoId=g1&asignaturaId=a1&periodoId=p1');
    });
  });

  describe('parseSpreadsheetParams', () => {
    it('parsea params existentes a objeto de filtros', () => {
      const params = new URLSearchParams('grupoId=g1&periodoId=p1');
      expect(parseSpreadsheetParams(params)).toEqual({ grupoId: 'g1', periodoId: 'p1' });
    });

    it('ignora params vacíos', () => {
      const params = new URLSearchParams('grupoId=&periodoId=p1');
      expect(parseSpreadsheetParams(params)).toEqual({ periodoId: 'p1' });
    });

    it('retorna objeto vacío cuando no hay params relevantes', () => {
      const params = new URLSearchParams('otroParam=valor');
      expect(parseSpreadsheetParams(params)).toEqual({});
    });
  });

  // ─── Property-Based Tests ───────────────────────────────────────────────────

  // Feature: integracion-modulos-ux, Property 9: Deep-link URL round-trip
  describe('Property 9: Deep-link URL round-trip', () => {
    /**
     * Validates: Requirements 10.2, 10.3
     *
     * Para cualquier objeto de filtros con valores string no vacíos,
     * buildSpreadsheetLink seguido de parseSpreadsheetParams debe
     * producir un objeto equivalente al original.
     */
    it('round-trip con todos los filtros no vacíos produce objeto equivalente', () => {
      const nonEmptyString = fc.string({ minLength: 1, maxLength: 50 })
        .filter(s => !s.includes('&') && !s.includes('=') && !s.includes('?') && !s.includes('#'));

      fc.assert(
        fc.property(
          fc.record({
            grupoId: nonEmptyString,
            asignaturaId: nonEmptyString,
            periodoId: nonEmptyString
          }),
          (filters) => {
            const link = buildSpreadsheetLink(filters);
            const queryString = link.split('?')[1];
            const parsed = parseSpreadsheetParams(new URLSearchParams(queryString));

            expect(parsed.grupoId).toBe(filters.grupoId);
            expect(parsed.asignaturaId).toBe(filters.asignaturaId);
            expect(parsed.periodoId).toBe(filters.periodoId);
          }
        ),
        { numRuns: 100 }
      );
    });

    it('valores vacíos no aparecen en la URL y se parsean como undefined', () => {
      const maybeEmpty = fc.oneof(
        fc.constant(''),
        fc.constant(undefined),
        fc.constant(null)
      );

      const nonEmptyString = fc.string({ minLength: 1, maxLength: 50 })
        .filter(s => !s.includes('&') && !s.includes('=') && !s.includes('?') && !s.includes('#'));

      fc.assert(
        fc.property(
          fc.record({
            grupoId: fc.oneof(nonEmptyString, maybeEmpty),
            asignaturaId: fc.oneof(nonEmptyString, maybeEmpty),
            periodoId: fc.oneof(nonEmptyString, maybeEmpty)
          }),
          (filters) => {
            const link = buildSpreadsheetLink(filters);
            const queryString = link.split('?')[1] || '';
            const parsed = parseSpreadsheetParams(new URLSearchParams(queryString));

            for (const key of ['grupoId', 'asignaturaId', 'periodoId']) {
              const original = filters[key];
              if (original === '' || original === null || original === undefined) {
                // Valores vacíos/null/undefined no deben aparecer en la URL
                expect(link).not.toContain(`${key}=`);
                // Y se parsean como undefined (no presentes en el objeto)
                expect(parsed[key]).toBeUndefined();
              } else {
                // Valores no vacíos deben hacer round-trip correctamente
                expect(parsed[key]).toBe(original);
              }
            }
          }
        ),
        { numRuns: 100 }
      );
    });
  });
});
