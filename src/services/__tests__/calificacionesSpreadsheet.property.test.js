import { describe, it, expect } from 'vitest';
import fc from 'fast-check';
import { getColorForValue, getAccessibilityIndicator } from '../calificacionesSpreadsheetService.js';

// ─── Generadores ────────────────────────────────────────────────────────────────

/** Valor numérico válido en [0, 10] redondeado a 1 decimal */
const validValue = fc
  .double({ min: 0, max: 10, noNaN: true })
  .map(v => Math.round(v * 10) / 10);

/** Umbrales válidos donde verde > amarillo, ambos redondeados a 1 decimal */
const validThresholds = fc
  .record({
    verde: fc.double({ min: 0.1, max: 10, noNaN: true }),
    amarillo: fc.double({ min: 0, max: 9.9, noNaN: true })
  })
  .filter(u => u.verde > u.amarillo)
  .map(u => ({
    verde: Math.round(u.verde * 10) / 10,
    amarillo: Math.round(u.amarillo * 10) / 10
  }))
  .filter(u => u.verde > u.amarillo);

/** Valor nullish (null o undefined) */
const nullishValue = fc.constantFrom(null, undefined);

// ─── Property 1: Clasificación correcta de color por rango ──────────────────────

describe('Property 1: Clasificación correcta de color por rango', () => {
  /**
   * Validates: Requirements 2.1, 2.2, 2.3, 7.1, 7.2, 7.3
   */
  it('retorna verde cuando value >= umbralVerde', () => {
    fc.assert(
      fc.property(validValue, validThresholds, (value, umbrales) => {
        if (value >= umbrales.verde) {
          expect(getColorForValue(value, umbrales)).toBe('verde');
        }
      }),
      { numRuns: 100 }
    );
  });

  it('retorna amarillo cuando umbralAmarillo <= value < umbralVerde', () => {
    fc.assert(
      fc.property(validValue, validThresholds, (value, umbrales) => {
        if (value >= umbrales.amarillo && value < umbrales.verde) {
          expect(getColorForValue(value, umbrales)).toBe('amarillo');
        }
      }),
      { numRuns: 100 }
    );
  });

  it('retorna rojo cuando value < umbralAmarillo', () => {
    fc.assert(
      fc.property(validValue, validThresholds, (value, umbrales) => {
        if (value < umbrales.amarillo) {
          expect(getColorForValue(value, umbrales)).toBe('rojo');
        }
      }),
      { numRuns: 100 }
    );
  });

  it('clasificación completa: cada valor cae exactamente en un rango', () => {
    fc.assert(
      fc.property(validValue, validThresholds, (value, umbrales) => {
        const color = getColorForValue(value, umbrales);
        if (value >= umbrales.verde) {
          expect(color).toBe('verde');
        } else if (value >= umbrales.amarillo) {
          expect(color).toBe('amarillo');
        } else {
          expect(color).toBe('rojo');
        }
      }),
      { numRuns: 100 }
    );
  });
});

// ─── Property 2: Exhaustividad y determinismo del output ────────────────────────

describe('Property 2: Exhaustividad y determinismo del output', () => {
  /**
   * Validates: Requirements 2.4, 7.4, 7.5
   */
  const validColors = new Set(['verde', 'amarillo', 'rojo', 'neutro']);

  it('para cualquier valor numérico en [0,10], retorna exactamente un color del set válido', () => {
    fc.assert(
      fc.property(validValue, validThresholds, (value, umbrales) => {
        const color = getColorForValue(value, umbrales);
        expect(validColors.has(color)).toBe(true);
      }),
      { numRuns: 100 }
    );
  });

  it('para valores null/undefined, retorna exactamente neutro', () => {
    fc.assert(
      fc.property(nullishValue, validThresholds, (value, umbrales) => {
        const color = getColorForValue(value, umbrales);
        expect(color).toBe('neutro');
        expect(validColors.has(color)).toBe(true);
      }),
      { numRuns: 100 }
    );
  });

  it('es idempotente: llamar dos veces con mismos inputs produce el mismo resultado', () => {
    fc.assert(
      fc.property(validValue, validThresholds, (value, umbrales) => {
        const result1 = getColorForValue(value, umbrales);
        const result2 = getColorForValue(value, umbrales);
        expect(result1).toBe(result2);
      }),
      { numRuns: 100 }
    );
  });

  it('idempotencia con valores nullish', () => {
    fc.assert(
      fc.property(nullishValue, validThresholds, (value, umbrales) => {
        const result1 = getColorForValue(value, umbrales);
        const result2 = getColorForValue(value, umbrales);
        expect(result1).toBe(result2);
      }),
      { numRuns: 100 }
    );
  });
});

// ─── Property 3: Coherencia del indicador de accesibilidad con el color ─────────

describe('Property 3: Coherencia del indicador de accesibilidad con el color', () => {
  /**
   * Validates: Requirements 4.1, 4.2, 4.3
   */
  it('verde produce icono ✓ y label dominio', () => {
    fc.assert(
      fc.property(validValue, validThresholds, (value, umbrales) => {
        const color = getColorForValue(value, umbrales);
        if (color === 'verde') {
          const indicator = getAccessibilityIndicator(color);
          expect(indicator).toEqual({ icon: '✓', label: 'dominio' });
        }
      }),
      { numRuns: 100 }
    );
  });

  it('amarillo produce icono — y label en desarrollo', () => {
    fc.assert(
      fc.property(validValue, validThresholds, (value, umbrales) => {
        const color = getColorForValue(value, umbrales);
        if (color === 'amarillo') {
          const indicator = getAccessibilityIndicator(color);
          expect(indicator).toEqual({ icon: '—', label: 'en desarrollo' });
        }
      }),
      { numRuns: 100 }
    );
  });

  it('rojo produce icono ▼ y label requiere apoyo', () => {
    fc.assert(
      fc.property(validValue, validThresholds, (value, umbrales) => {
        const color = getColorForValue(value, umbrales);
        if (color === 'rojo') {
          const indicator = getAccessibilityIndicator(color);
          expect(indicator).toEqual({ icon: '▼', label: 'requiere apoyo' });
        }
      }),
      { numRuns: 100 }
    );
  });

  it('neutro (null/undefined) produce icon null y label vacío', () => {
    fc.assert(
      fc.property(nullishValue, validThresholds, (value, umbrales) => {
        const color = getColorForValue(value, umbrales);
        expect(color).toBe('neutro');
        const indicator = getAccessibilityIndicator(color);
        expect(indicator).toEqual({ icon: null, label: '' });
      }),
      { numRuns: 100 }
    );
  });

  it('composición completa: getAccessibilityIndicator(getColorForValue(v, u)) siempre retorna indicador coherente', () => {
    fc.assert(
      fc.property(validValue, validThresholds, (value, umbrales) => {
        const color = getColorForValue(value, umbrales);
        const indicator = getAccessibilityIndicator(color);

        switch (color) {
          case 'verde':
            expect(indicator).toEqual({ icon: '✓', label: 'dominio' });
            break;
          case 'amarillo':
            expect(indicator).toEqual({ icon: '—', label: 'en desarrollo' });
            break;
          case 'rojo':
            expect(indicator).toEqual({ icon: '▼', label: 'requiere apoyo' });
            break;
          case 'neutro':
            expect(indicator).toEqual({ icon: null, label: '' });
            break;
          default:
            throw new Error(`Color inesperado: ${color}`);
        }
      }),
      { numRuns: 100 }
    );
  });
});
