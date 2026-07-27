import { describe, it, expect } from 'vitest';
import {
  getColorForValue,
  getAccessibilityIndicator
} from '../calificacionesSpreadsheetService.js';

/**
 * Unit tests para getColorForValue y getAccessibilityIndicator
 * Validates: Requirements 7.1, 7.2, 7.3, 7.4, 4.1, 4.2, 4.3
 */
describe('getColorForValue - ejemplos y edge cases', () => {
  const umbrales = { verde: 8, amarillo: 6 };

  // ─── Ejemplos básicos ─────────────────────────────────────────────────────────

  it('valor 9 → verde', () => {
    expect(getColorForValue(9, umbrales)).toBe('verde');
  });

  it('valor 7 → amarillo', () => {
    expect(getColorForValue(7, umbrales)).toBe('amarillo');
  });

  it('valor 4 → rojo', () => {
    expect(getColorForValue(4, umbrales)).toBe('rojo');
  });

  it('null → neutro', () => {
    expect(getColorForValue(null, umbrales)).toBe('neutro');
  });

  // ─── Edge cases ───────────────────────────────────────────────────────────────

  it('valor exacto en umbral verde (8 → verde)', () => {
    expect(getColorForValue(8, umbrales)).toBe('verde');
  });

  it('valor exacto en umbral amarillo (6 → amarillo)', () => {
    expect(getColorForValue(6, umbrales)).toBe('amarillo');
  });

  it('valor 0 → rojo', () => {
    expect(getColorForValue(0, umbrales)).toBe('rojo');
  });

  it('valor 10 → verde', () => {
    expect(getColorForValue(10, umbrales)).toBe('verde');
  });
});

describe('getAccessibilityIndicator - mapeo color a icono/label', () => {
  it('verde → {icon: "✓", label: "dominio"}', () => {
    expect(getAccessibilityIndicator('verde')).toEqual({ icon: '✓', label: 'dominio' });
  });

  it('amarillo → {icon: "—", label: "en desarrollo"}', () => {
    expect(getAccessibilityIndicator('amarillo')).toEqual({ icon: '—', label: 'en desarrollo' });
  });

  it('rojo → {icon: "▼", label: "requiere apoyo"}', () => {
    expect(getAccessibilityIndicator('rojo')).toEqual({ icon: '▼', label: 'requiere apoyo' });
  });

  it('neutro → {icon: null, label: ""}', () => {
    expect(getAccessibilityIndicator('neutro')).toEqual({ icon: null, label: '' });
  });
});
