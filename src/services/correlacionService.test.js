import { describe, it, expect } from 'vitest';
import { calcularCorrelacion } from './correlacionService.js';

describe('correlacionService - calcularCorrelacion', () => {
  it('retorna sin datos cuando el array está vacío', () => {
    const resultado = calcularCorrelacion([]);
    expect(resultado).toEqual({
      hayAlerta: false,
      diferencia: null,
      mensaje: 'Sin datos de asistencia para calcular correlación',
      estudiantesEnRiesgo: 0,
      totalEstudiantes: 0
    });
  });

  it('retorna sin datos cuando datos es null', () => {
    const resultado = calcularCorrelacion(null);
    expect(resultado).toEqual({
      hayAlerta: false,
      diferencia: null,
      mensaje: 'Sin datos de asistencia para calcular correlación',
      estudiantesEnRiesgo: 0,
      totalEstudiantes: 0
    });
  });

  it('retorna mensaje adecuado cuando todos tienen ≥80% asistencia', () => {
    const datos = [
      { estudianteId: '1', porcentajeAsistencia: 90, promedioCalif: 8.5 },
      { estudianteId: '2', porcentajeAsistencia: 85, promedioCalif: 7.0 },
      { estudianteId: '3', porcentajeAsistencia: 80, promedioCalif: 9.0 }
    ];

    const resultado = calcularCorrelacion(datos);
    expect(resultado.hayAlerta).toBe(false);
    expect(resultado.diferencia).toBeNull();
    expect(resultado.mensaje).toBe('Todos los alumnos mantienen asistencia adecuada (≥80%)');
    expect(resultado.estudiantesEnRiesgo).toBe(0);
    expect(resultado.totalEstudiantes).toBe(3);
  });

  it('calcula la diferencia correctamente cuando hay alumnos bajo el umbral', () => {
    const datos = [
      { estudianteId: '1', porcentajeAsistencia: 90, promedioCalif: 9.0 },
      { estudianteId: '2', porcentajeAsistencia: 85, promedioCalif: 8.0 },
      { estudianteId: '3', porcentajeAsistencia: 70, promedioCalif: 6.0 },
      { estudianteId: '4', porcentajeAsistencia: 60, promedioCalif: 5.0 }
    ];

    const resultado = calcularCorrelacion(datos);
    // Promedio sobre umbral: (9.0 + 8.0) / 2 = 8.5
    // Promedio bajo umbral: (6.0 + 5.0) / 2 = 5.5
    // Diferencia: 8.5 - 5.5 = 3.0
    expect(resultado.hayAlerta).toBe(true);
    expect(resultado.diferencia).toBe(3.0);
    expect(resultado.estudiantesEnRiesgo).toBe(2);
    expect(resultado.totalEstudiantes).toBe(4);
    expect(resultado.mensaje).toContain('3');
    expect(resultado.mensaje).toContain('puntos menor');
  });

  it('maneja el caso donde un solo alumno está bajo el umbral', () => {
    const datos = [
      { estudianteId: '1', porcentajeAsistencia: 95, promedioCalif: 8.0 },
      { estudianteId: '2', porcentajeAsistencia: 90, promedioCalif: 9.0 },
      { estudianteId: '3', porcentajeAsistencia: 50, promedioCalif: 6.0 }
    ];

    const resultado = calcularCorrelacion(datos);
    // Promedio sobre: (8.0 + 9.0) / 2 = 8.5
    // Promedio bajo: 6.0
    // Diferencia: 8.5 - 6.0 = 2.5
    expect(resultado.hayAlerta).toBe(true);
    expect(resultado.diferencia).toBe(2.5);
    expect(resultado.estudiantesEnRiesgo).toBe(1);
  });

  it('usa umbral personalizado cuando se proporciona', () => {
    const datos = [
      { estudianteId: '1', porcentajeAsistencia: 75, promedioCalif: 7.0 },
      { estudianteId: '2', porcentajeAsistencia: 65, promedioCalif: 6.0 }
    ];

    // Con umbral default (80), ambos están bajo el umbral
    const resultado80 = calcularCorrelacion(datos, 80);
    expect(resultado80.hayAlerta).toBe(true);
    expect(resultado80.estudiantesEnRiesgo).toBe(2);

    // Con umbral 70, solo uno está bajo
    const resultado70 = calcularCorrelacion(datos, 70);
    expect(resultado70.hayAlerta).toBe(true);
    expect(resultado70.estudiantesEnRiesgo).toBe(1);
  });

  it('redondea la diferencia a 1 decimal', () => {
    const datos = [
      { estudianteId: '1', porcentajeAsistencia: 90, promedioCalif: 8.33 },
      { estudianteId: '2', porcentajeAsistencia: 50, promedioCalif: 6.67 }
    ];

    const resultado = calcularCorrelacion(datos);
    // Diferencia: 8.33 - 6.67 = 1.66 → redondeado a 1.7
    expect(resultado.diferencia).toBe(1.7);
  });

  it('maneja cuando todos los alumnos están bajo el umbral', () => {
    const datos = [
      { estudianteId: '1', porcentajeAsistencia: 50, promedioCalif: 5.0 },
      { estudianteId: '2', porcentajeAsistencia: 60, promedioCalif: 6.0 }
    ];

    const resultado = calcularCorrelacion(datos);
    expect(resultado.hayAlerta).toBe(true);
    expect(resultado.diferencia).toBeNull();
    expect(resultado.estudiantesEnRiesgo).toBe(2);
    expect(resultado.totalEstudiantes).toBe(2);
  });

  it('el umbral 80 es exclusivo (79% es bajo, 80% es adecuado)', () => {
    const datos = [
      { estudianteId: '1', porcentajeAsistencia: 80, promedioCalif: 8.0 },
      { estudianteId: '2', porcentajeAsistencia: 79, promedioCalif: 6.0 }
    ];

    const resultado = calcularCorrelacion(datos);
    expect(resultado.hayAlerta).toBe(true);
    expect(resultado.estudiantesEnRiesgo).toBe(1);
    // 80% está sobre el umbral, 79% bajo
    expect(resultado.diferencia).toBe(2.0);
  });
});
