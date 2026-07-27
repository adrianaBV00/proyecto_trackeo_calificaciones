import { describe, it, expect, vi, beforeEach } from 'vitest';
import { aplicarAgrupaciones } from './agrupacionReportesService.js';

// Mock de db para getAgrupacionesConAsignaturas
vi.mock('../data/db.js', () => {
  const agrupacionStore = [
    { id: 1, nombre: 'Lenguaje', asignaturasIds: ['1', '2'] },
    { id: 2, nombre: 'Ciencias', asignaturasIds: ['3', '4'] }
  ];

  return {
    db: {
      agrupacionAsignaturas: {
        toArray: vi.fn(async () => agrupacionStore)
      }
    }
  };
});

describe('aplicarAgrupaciones', () => {
  it('retorna array vacío si calificaciones no es array', () => {
    expect(aplicarAgrupaciones(null, [])).toEqual([]);
    expect(aplicarAgrupaciones(undefined, [])).toEqual([]);
  });

  it('retorna array vacío si agrupaciones no es array', () => {
    expect(aplicarAgrupaciones([], null)).toEqual([]);
    expect(aplicarAgrupaciones([], undefined)).toEqual([]);
  });

  it('retorna todas las asignaturas como no agrupadas si no hay agrupaciones', () => {
    const calificaciones = [
      { asignaturaId: '1', nombre: 'Matemáticas', promedio: 8.5 },
      { asignaturaId: '2', nombre: 'Español', promedio: 9.0 }
    ];

    const resultado = aplicarAgrupaciones(calificaciones, []);

    expect(resultado).toEqual([
      { nombre: 'Matemáticas', promedio: 8.5, esAgrupacion: false },
      { nombre: 'Español', promedio: 9.0, esAgrupacion: false }
    ]);
  });

  it('agrupa asignaturas miembro en una sola entrada con promedio', () => {
    const calificaciones = [
      { asignaturaId: '1', nombre: 'Español', promedio: 8.0 },
      { asignaturaId: '2', nombre: 'Inglés', promedio: 9.0 },
      { asignaturaId: '3', nombre: 'Matemáticas', promedio: 7.5 }
    ];
    const agrupaciones = [
      { id: '1', nombre: 'Lenguaje', asignaturaIds: ['1', '2'] }
    ];

    const resultado = aplicarAgrupaciones(calificaciones, agrupaciones);

    expect(resultado).toHaveLength(2); // 1 no agrupada + 1 agrupación
    expect(resultado).toContainEqual({ nombre: 'Matemáticas', promedio: 7.5, esAgrupacion: false });
    expect(resultado).toContainEqual({ nombre: 'Lenguaje', promedio: 8.5, esAgrupacion: true });
  });

  it('calcula promedio excluyendo miembros con promedio null', () => {
    const calificaciones = [
      { asignaturaId: '1', nombre: 'Español', promedio: 8.0 },
      { asignaturaId: '2', nombre: 'Inglés', promedio: null }
    ];
    const agrupaciones = [
      { id: '1', nombre: 'Lenguaje', asignaturaIds: ['1', '2'] }
    ];

    const resultado = aplicarAgrupaciones(calificaciones, agrupaciones);

    expect(resultado).toHaveLength(1);
    expect(resultado[0]).toEqual({ nombre: 'Lenguaje', promedio: 8.0, esAgrupacion: true });
  });

  it('retorna null como promedio si todos los miembros tienen promedio null', () => {
    const calificaciones = [
      { asignaturaId: '1', nombre: 'Español', promedio: null },
      { asignaturaId: '2', nombre: 'Inglés', promedio: null }
    ];
    const agrupaciones = [
      { id: '1', nombre: 'Lenguaje', asignaturaIds: ['1', '2'] }
    ];

    const resultado = aplicarAgrupaciones(calificaciones, agrupaciones);

    expect(resultado).toHaveLength(1);
    expect(resultado[0]).toEqual({ nombre: 'Lenguaje', promedio: null, esAgrupacion: true });
  });

  it('preserva el promedio original de asignaturas no agrupadas', () => {
    const calificaciones = [
      { asignaturaId: '1', nombre: 'Español', promedio: 8.0 },
      { asignaturaId: '2', nombre: 'Inglés', promedio: 9.0 },
      { asignaturaId: '3', nombre: 'Matemáticas', promedio: 7.0 }
    ];
    const agrupaciones = [
      { id: '1', nombre: 'Lenguaje', asignaturaIds: ['1', '2'] }
    ];

    const resultado = aplicarAgrupaciones(calificaciones, agrupaciones);
    const mate = resultado.find(r => r.nombre === 'Matemáticas');

    expect(mate).toEqual({ nombre: 'Matemáticas', promedio: 7.0, esAgrupacion: false });
  });

  it('la cantidad de filas = no agrupadas + cantidad de agrupaciones', () => {
    const calificaciones = [
      { asignaturaId: '1', nombre: 'Español', promedio: 8.0 },
      { asignaturaId: '2', nombre: 'Inglés', promedio: 9.0 },
      { asignaturaId: '3', nombre: 'Ciencias', promedio: 7.5 },
      { asignaturaId: '4', nombre: 'Matemáticas', promedio: 6.0 }
    ];
    const agrupaciones = [
      { id: '1', nombre: 'Lenguaje', asignaturaIds: ['1', '2'] },
      { id: '2', nombre: 'Exactas', asignaturaIds: ['3'] }
    ];

    const resultado = aplicarAgrupaciones(calificaciones, agrupaciones);

    // 1 no agrupada (Matemáticas) + 2 agrupaciones
    expect(resultado).toHaveLength(3);
  });

  it('maneja asignaturaIds que no existen en calificaciones', () => {
    const calificaciones = [
      { asignaturaId: '1', nombre: 'Español', promedio: 8.0 }
    ];
    const agrupaciones = [
      { id: '1', nombre: 'Lenguaje', asignaturaIds: ['1', '99'] }
    ];

    const resultado = aplicarAgrupaciones(calificaciones, agrupaciones);

    // Solo Español contribuye (99 no existe)
    expect(resultado).toHaveLength(1);
    expect(resultado[0]).toEqual({ nombre: 'Lenguaje', promedio: 8.0, esAgrupacion: true });
  });

  it('redondea el promedio a 1 decimal', () => {
    const calificaciones = [
      { asignaturaId: '1', nombre: 'Español', promedio: 8.3 },
      { asignaturaId: '2', nombre: 'Inglés', promedio: 8.4 },
      { asignaturaId: '3', nombre: 'Lectura', promedio: 8.5 }
    ];
    const agrupaciones = [
      { id: '1', nombre: 'Lenguaje', asignaturaIds: ['1', '2', '3'] }
    ];

    const resultado = aplicarAgrupaciones(calificaciones, agrupaciones);

    // (8.3 + 8.4 + 8.5) / 3 = 25.2 / 3 = 8.4
    expect(resultado[0].promedio).toBe(8.4);
  });
});

describe('getAgrupacionesConAsignaturas', () => {
  it('retorna agrupaciones con formato correcto', async () => {
    const { getAgrupacionesConAsignaturas } = await import('./agrupacionReportesService.js');

    const resultado = await getAgrupacionesConAsignaturas();

    expect(resultado).toHaveLength(2);
    expect(resultado[0]).toEqual({
      id: '1',
      nombre: 'Lenguaje',
      asignaturaIds: ['1', '2']
    });
    expect(resultado[1]).toEqual({
      id: '2',
      nombre: 'Ciencias',
      asignaturaIds: ['3', '4']
    });
  });
});
