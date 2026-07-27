import { describe, it, expect } from 'vitest';
import {
  generarNombrePeriodo,
  validarFechasCiclo,
  generarPeriodos,
  validarPeriodosNoSolapados,
} from './cicloEscolarService';

describe('cicloEscolarService - Funciones globales', () => {
  describe('generarNombrePeriodo', () => {
    it('genera nombre con tipo capitalizado y número secuencial', () => {
      expect(generarNombrePeriodo('bimestre', 1)).toBe('Bimestre 1');
      expect(generarNombrePeriodo('bimestre', 5)).toBe('Bimestre 5');
      expect(generarNombrePeriodo('trimestre', 2)).toBe('Trimestre 2');
      expect(generarNombrePeriodo('semestre', 1)).toBe('Semestre 1');
      expect(generarNombrePeriodo('cuatrimestre', 3)).toBe('Cuatrimestre 3');
    });
  });

  describe('validarFechasCiclo', () => {
    it('acepta cuando fechaFin es al menos 1 día posterior a fechaInicio', () => {
      expect(validarFechasCiclo('2024-01-01', '2024-01-02')).toBe(true);
      expect(validarFechasCiclo('2024-08-01', '2025-07-01')).toBe(true);
    });

    it('rechaza cuando fechaFin es igual o anterior a fechaInicio', () => {
      expect(validarFechasCiclo('2024-01-01', '2024-01-01')).toBe(false);
      expect(validarFechasCiclo('2024-06-01', '2024-01-01')).toBe(false);
    });
  });

  describe('generarPeriodos', () => {
    it('genera 5 periodos para bimestre', () => {
      const periodos = generarPeriodos('2024-08-01', '2025-07-01', 'bimestre');
      expect(periodos).toHaveLength(5);
      expect(periodos[0].nombre).toBe('Bimestre 1');
      expect(periodos[4].nombre).toBe('Bimestre 5');
    });

    it('genera 3 periodos para trimestre', () => {
      const periodos = generarPeriodos('2024-08-01', '2025-07-01', 'trimestre');
      expect(periodos).toHaveLength(3);
      expect(periodos[0].nombre).toBe('Trimestre 1');
      expect(periodos[2].nombre).toBe('Trimestre 3');
    });

    it('genera 2 periodos para semestre', () => {
      const periodos = generarPeriodos('2024-08-01', '2025-07-01', 'semestre');
      expect(periodos).toHaveLength(2);
      expect(periodos[0].nombre).toBe('Semestre 1');
      expect(periodos[1].nombre).toBe('Semestre 2');
    });

    it('genera 3 periodos para cuatrimestre', () => {
      const periodos = generarPeriodos('2024-08-01', '2025-07-01', 'cuatrimestre');
      expect(periodos).toHaveLength(3);
      expect(periodos[0].nombre).toBe('Cuatrimestre 1');
      expect(periodos[2].nombre).toBe('Cuatrimestre 3');
    });

    it('el primer periodo empieza en la fecha de inicio del ciclo', () => {
      const periodos = generarPeriodos('2024-08-01', '2025-07-01', 'bimestre');
      expect(periodos[0].fechaInicio).toBe('2024-08-01');
    });

    it('el último periodo termina en la fecha de fin del ciclo', () => {
      const periodos = generarPeriodos('2024-08-01', '2025-07-01', 'bimestre');
      expect(periodos[4].fechaFin).toBe('2025-07-01');
    });

    it('los periodos cubren el rango completo sin huecos mayores a 1 día', () => {
      const periodos = generarPeriodos('2024-08-01', '2025-07-01', 'trimestre');
      for (let i = 1; i < periodos.length; i++) {
        const prevFin = new Date(periodos[i - 1].fechaFin);
        const currInicio = new Date(periodos[i].fechaInicio);
        // La diferencia entre el inicio de un periodo y el fin del anterior debería ser 1 día
        const diffDays = (currInicio.getTime() - prevFin.getTime()) / 86400000;
        expect(diffDays).toBe(1);
      }
    });

    it('lanza error para tipo de división no válido', () => {
      expect(() => generarPeriodos('2024-08-01', '2025-07-01', 'quinquemestre'))
        .toThrow('Tipo de división no válido');
    });
  });

  describe('validarPeriodosNoSolapados', () => {
    it('acepta periodos válidos dentro del rango del ciclo sin solapamiento', () => {
      const periodos = [
        { fechaInicio: '2024-08-01', fechaFin: '2024-10-15' },
        { fechaInicio: '2024-10-16', fechaFin: '2024-12-31' },
        { fechaInicio: '2025-01-01', fechaFin: '2025-03-15' },
      ];
      const result = validarPeriodosNoSolapados(periodos, '2024-08-01', '2025-03-15');
      expect(result.valido).toBe(true);
    });

    it('rechaza periodos que se solapan', () => {
      const periodos = [
        { fechaInicio: '2024-08-01', fechaFin: '2024-10-15' },
        { fechaInicio: '2024-10-10', fechaFin: '2024-12-31' }, // solapa con el anterior
      ];
      const result = validarPeriodosNoSolapados(periodos, '2024-08-01', '2024-12-31');
      expect(result.valido).toBe(false);
      expect(result.error).toContain('solapa');
    });

    it('rechaza periodos fuera del rango del ciclo', () => {
      const periodos = [
        { fechaInicio: '2024-07-01', fechaFin: '2024-10-15' }, // antes del inicio del ciclo
      ];
      const result = validarPeriodosNoSolapados(periodos, '2024-08-01', '2025-03-15');
      expect(result.valido).toBe(false);
      expect(result.error).toContain('fuera del rango');
    });

    it('rechaza periodos con fecha de inicio posterior a fecha de fin', () => {
      const periodos = [
        { fechaInicio: '2024-10-15', fechaFin: '2024-08-01' }, // invertido
      ];
      const result = validarPeriodosNoSolapados(periodos, '2024-08-01', '2025-03-15');
      expect(result.valido).toBe(false);
      expect(result.error).toContain('posterior a su fecha de fin');
    });
  });
});
