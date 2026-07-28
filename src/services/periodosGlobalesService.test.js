import { describe, it, expect, vi, beforeEach } from 'vitest';
import {
  getBimestreActivoFallback,
  getBimestresFallback,
  determinarPeriodoActivo,
  getPeriodosYActivo,
  getPeriodosGlobales,
  getCicloEscolarActivo,
} from './periodosGlobalesService.js';

// Mock Dexie db
vi.mock('../data/db.js', () => ({
  db: {
    ciclosEscolares: {
      toArray: vi.fn(),
    },
    periodosGlobales: {
      where: vi.fn(),
    },
  },
}));

import { db } from '../data/db.js';

describe('periodosGlobalesService', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('getBimestreActivoFallback', () => {
    it('returns 1 for months 8-9 (agosto-septiembre)', () => {
      expect(getBimestreActivoFallback(8)).toBe(1);
      expect(getBimestreActivoFallback(9)).toBe(1);
    });

    it('returns 2 for months 10-11 (octubre-noviembre)', () => {
      expect(getBimestreActivoFallback(10)).toBe(2);
      expect(getBimestreActivoFallback(11)).toBe(2);
    });

    it('returns 3 for months 12 and 1 (diciembre-enero)', () => {
      expect(getBimestreActivoFallback(12)).toBe(3);
      expect(getBimestreActivoFallback(1)).toBe(3);
    });

    it('returns 4 for months 2-3 (febrero-marzo)', () => {
      expect(getBimestreActivoFallback(2)).toBe(4);
      expect(getBimestreActivoFallback(3)).toBe(4);
    });

    it('returns 5 for months 4-7 (abril-julio)', () => {
      expect(getBimestreActivoFallback(4)).toBe(5);
      expect(getBimestreActivoFallback(5)).toBe(5);
      expect(getBimestreActivoFallback(6)).toBe(5);
      expect(getBimestreActivoFallback(7)).toBe(5);
    });

    it('returns a valid bimestre (1-5) when no month is passed', () => {
      const result = getBimestreActivoFallback();
      expect(result).toBeGreaterThanOrEqual(1);
      expect(result).toBeLessThanOrEqual(5);
    });
  });

  describe('getBimestresFallback', () => {
    it('returns 5 bimestres', () => {
      const result = getBimestresFallback();
      expect(result).toHaveLength(5);
    });

    it('each bimestre has id and nombre', () => {
      const result = getBimestresFallback();
      result.forEach((b, i) => {
        expect(b.id).toBe(i + 1);
        expect(b.nombre).toBe(`Bimestre ${i + 1}`);
      });
    });
  });

  describe('determinarPeriodoActivo', () => {
    const periodos = [
      { id: 1, nombre: 'Trimestre 1', fechaInicio: '2024-08-01', fechaFin: '2024-11-30' },
      { id: 2, nombre: 'Trimestre 2', fechaInicio: '2024-12-01', fechaFin: '2025-03-31' },
      { id: 3, nombre: 'Trimestre 3', fechaInicio: '2025-04-01', fechaFin: '2025-07-31' },
    ];

    it('returns the period containing the given date', () => {
      const result = determinarPeriodoActivo(periodos, new Date('2024-10-15'));
      expect(result).toEqual(periodos[0]);
    });

    it('returns second period for a date in December', () => {
      const result = determinarPeriodoActivo(periodos, new Date('2025-01-15'));
      expect(result).toEqual(periodos[1]);
    });

    it('returns third period for a date in May', () => {
      const result = determinarPeriodoActivo(periodos, new Date('2025-05-20'));
      expect(result).toEqual(periodos[2]);
    });

    it('returns first period when date does not fall in any range', () => {
      const result = determinarPeriodoActivo(periodos, new Date('2024-07-01'));
      expect(result).toEqual(periodos[0]);
    });

    it('returns null for empty periodos array', () => {
      const result = determinarPeriodoActivo([], new Date('2024-10-15'));
      expect(result).toBeNull();
    });

    it('returns null for null periodos', () => {
      const result = determinarPeriodoActivo(null, new Date('2024-10-15'));
      expect(result).toBeNull();
    });
  });

  describe('getCicloEscolarActivo', () => {
    it('returns the ciclo whose fechaFin is in the future', async () => {
      const tomorrow = new Date();
      tomorrow.setDate(tomorrow.getDate() + 1);
      const tomorrowStr = tomorrow.toISOString().split('T')[0];

      const ciclos = [
        { id: 1, fechaInicio: '2023-08-01', fechaFin: '2024-07-31' },
        { id: 2, fechaInicio: '2024-08-01', fechaFin: tomorrowStr },
      ];
      db.ciclosEscolares.toArray.mockResolvedValue(ciclos);

      const result = await getCicloEscolarActivo();
      expect(result.id).toBe(2);
    });

    it('returns null when no ciclos have future fechaFin', async () => {
      const ciclos = [
        { id: 1, fechaInicio: '2022-08-01', fechaFin: '2023-07-31' },
      ];
      db.ciclosEscolares.toArray.mockResolvedValue(ciclos);

      const result = await getCicloEscolarActivo();
      expect(result).toBeNull();
    });

    it('returns null when no ciclos exist', async () => {
      db.ciclosEscolares.toArray.mockResolvedValue([]);

      const result = await getCicloEscolarActivo();
      expect(result).toBeNull();
    });
  });

  describe('getPeriodosGlobales', () => {
    it('returns sorted periodos for a given cicloEscolarId', async () => {
      const periodos = [
        { id: 2, cicloEscolarId: 1, nombre: 'Trimestre 2', fechaInicio: '2024-12-01', fechaFin: '2025-03-31' },
        { id: 1, cicloEscolarId: 1, nombre: 'Trimestre 1', fechaInicio: '2024-08-01', fechaFin: '2024-11-30' },
      ];
      const mockEquals = vi.fn().mockReturnValue({
        toArray: vi.fn().mockResolvedValue(periodos),
      });
      db.periodosGlobales.where.mockReturnValue({ equals: mockEquals });

      const result = await getPeriodosGlobales(1);
      expect(result[0].nombre).toBe('Trimestre 1');
      expect(result[1].nombre).toBe('Trimestre 2');
    });

    it('returns empty array when no ciclo is active and no cicloEscolarId passed', async () => {
      db.ciclosEscolares.toArray.mockResolvedValue([]);

      const result = await getPeriodosGlobales();
      expect(result).toEqual([]);
    });
  });

  describe('getPeriodosYActivo', () => {
    it('returns configured periodos when periodosGlobales has entries', async () => {
      const periodos = [
        { id: 1, cicloEscolarId: 1, nombre: 'Trimestre 1', fechaInicio: '2024-08-01', fechaFin: '2024-11-30' },
        { id: 2, cicloEscolarId: 1, nombre: 'Trimestre 2', fechaInicio: '2024-12-01', fechaFin: '2025-03-31' },
        { id: 3, cicloEscolarId: 1, nombre: 'Trimestre 3', fechaInicio: '2025-04-01', fechaFin: '2025-07-31' },
      ];
      const mockEquals = vi.fn().mockReturnValue({
        toArray: vi.fn().mockResolvedValue(periodos),
      });
      db.periodosGlobales.where.mockReturnValue({ equals: mockEquals });

      const result = await getPeriodosYActivo(1, new Date('2024-10-15'));

      expect(result.esFallback).toBe(false);
      expect(result.periodos).toHaveLength(3);
      expect(result.periodoActivo.nombre).toBe('Trimestre 1');
    });

    it('returns 5 bimestres fallback when periodosGlobales is empty', async () => {
      const mockEquals = vi.fn().mockReturnValue({
        toArray: vi.fn().mockResolvedValue([]),
      });
      db.periodosGlobales.where.mockReturnValue({ equals: mockEquals });

      const result = await getPeriodosYActivo(1, new Date('2024-10-15'));

      expect(result.esFallback).toBe(true);
      expect(result.periodos).toHaveLength(5);
      expect(result.periodoActivo.id).toBe(2); // October → Bimestre 2
      expect(result.periodoActivo.nombre).toBe('Bimestre 2');
    });

    it('fallback bimestre activo matches getBimestreActivoFallback logic', async () => {
      const mockEquals = vi.fn().mockReturnValue({
        toArray: vi.fn().mockResolvedValue([]),
      });
      db.periodosGlobales.where.mockReturnValue({ equals: mockEquals });

      // Test with August → should be Bimestre 1
      const result = await getPeriodosYActivo(1, new Date('2024-08-15'));
      expect(result.periodoActivo.id).toBe(1);
      expect(result.periodoActivo.nombre).toBe('Bimestre 1');
    });
  });
});
