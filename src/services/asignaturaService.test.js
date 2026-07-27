import { describe, it, expect, beforeEach, vi } from 'vitest';
import {
  getAsignaturas,
  createAsignatura,
  updateAsignatura,
  deleteAsignatura,
  getAgrupaciones,
  createAgrupacion,
  updateAgrupacion,
  deleteAgrupacion,
  calcularPromedioAgrupacion
} from './asignaturaService.js';

// In-memory stores for mocking Dexie
let asignaturasStore = [];
let agrupacionStore = [];
let temasStore = [];
let ponderacionesStore = [];
let evaluacionesStore = [];
let calificacionesStore = [];
let idCounter = 1;

vi.mock('../data/db.js', () => {
  return {
    db: {
      asignaturas: {
        toArray: vi.fn(async () => asignaturasStore),
        get: vi.fn(async (id) => asignaturasStore.find(a => a.id === id)),
        add: vi.fn(async (item) => {
          const id = idCounter++;
          asignaturasStore.push({ ...item, id });
          return id;
        }),
        update: vi.fn(async (id, changes) => {
          const idx = asignaturasStore.findIndex(a => a.id === id);
          if (idx >= 0) asignaturasStore[idx] = { ...asignaturasStore[idx], ...changes };
        }),
        delete: vi.fn(async (id) => {
          asignaturasStore = asignaturasStore.filter(a => a.id !== id);
        })
      },
      agrupacionAsignaturas: {
        toArray: vi.fn(async () => agrupacionStore),
        get: vi.fn(async (id) => agrupacionStore.find(a => a.id === id)),
        add: vi.fn(async (item) => {
          const id = idCounter++;
          agrupacionStore.push({ ...item, id });
          return id;
        }),
        update: vi.fn(async (id, changes) => {
          const idx = agrupacionStore.findIndex(a => a.id === id);
          if (idx >= 0) agrupacionStore[idx] = { ...agrupacionStore[idx], ...changes };
        }),
        delete: vi.fn(async (id) => {
          agrupacionStore = agrupacionStore.filter(a => a.id !== id);
        })
      },
      temas: {
        where: vi.fn(() => ({
          equals: vi.fn((val) => ({
            count: vi.fn(async () => temasStore.filter(t => t.asignaturaId === val).length),
            toArray: vi.fn(async () => temasStore.filter(t => t.asignaturaId === val))
          }))
        }))
      },
      ponderaciones: {
        where: vi.fn(() => ({
          equals: vi.fn((val) => ({
            count: vi.fn(async () => ponderacionesStore.filter(p => p.materiaId === val).length),
            toArray: vi.fn(async () => ponderacionesStore.filter(p => p.materiaId === val))
          }))
        }))
      },
      evaluaciones: {
        where: vi.fn(() => ({
          equals: vi.fn((val) => ({
            toArray: vi.fn(async () => evaluacionesStore.filter(e => e.periodoId === val))
          }))
        }))
      },
      calificaciones: {
        where: vi.fn(() => ({
          equals: vi.fn((val) => ({
            first: vi.fn(async () => {
              if (Array.isArray(val)) {
                return calificacionesStore.find(
                  c => c.evaluacionId === val[0] && c.estudianteId === val[1]
                ) || null;
              }
              return null;
            })
          }))
        }))
      }
    }
  };
});

describe('asignaturaService', () => {
  beforeEach(() => {
    asignaturasStore = [];
    agrupacionStore = [];
    temasStore = [];
    ponderacionesStore = [];
    evaluacionesStore = [];
    calificacionesStore = [];
    idCounter = 1;
    vi.clearAllMocks();
  });

  // ─── CRUD Asignaturas ───

  describe('getAsignaturas', () => {
    it('retorna array vacío cuando no hay asignaturas', async () => {
      const result = await getAsignaturas();
      expect(result).toEqual([]);
    });

    it('retorna todas las asignaturas', async () => {
      asignaturasStore = [
        { id: 1, nombre: 'Español' },
        { id: 2, nombre: 'Matemáticas' }
      ];
      const result = await getAsignaturas();
      expect(result).toHaveLength(2);
      expect(result[0].nombre).toBe('Español');
    });
  });

  describe('createAsignatura', () => {
    it('crea una asignatura con nombre válido', async () => {
      const id = await createAsignatura('Español');
      expect(id).toBe('1');
      expect(asignaturasStore[0].nombre).toBe('Español');
    });

    it('rechaza nombre menor a 2 caracteres', async () => {
      await expect(createAsignatura('A')).rejects.toThrow('El nombre debe tener entre 2 y 80 caracteres');
    });

    it('rechaza nombre mayor a 80 caracteres', async () => {
      const nombreLargo = 'A'.repeat(81);
      await expect(createAsignatura(nombreLargo)).rejects.toThrow('El nombre debe tener entre 2 y 80 caracteres');
    });

    it('rechaza nombre vacío', async () => {
      await expect(createAsignatura('')).rejects.toThrow('El nombre debe tener entre 2 y 80 caracteres');
    });

    it('rechaza nombre duplicado case-insensitive', async () => {
      asignaturasStore = [{ id: 1, nombre: 'Español' }];
      await expect(createAsignatura('español')).rejects.toThrow('Ya existe una asignatura con ese nombre');
    });

    it('trim del nombre antes de guardar', async () => {
      await createAsignatura('  Inglés  ');
      expect(asignaturasStore[0].nombre).toBe('Inglés');
    });
  });

  describe('updateAsignatura', () => {
    it('actualiza el nombre de una asignatura existente', async () => {
      asignaturasStore = [{ id: 1, nombre: 'Español' }];
      await updateAsignatura(1, 'Lengua');
      expect(asignaturasStore[0].nombre).toBe('Lengua');
    });

    it('rechaza si la asignatura no existe', async () => {
      await expect(updateAsignatura(999, 'Test')).rejects.toThrow('La asignatura no existe');
    });

    it('rechaza nombre duplicado (excluyendo la misma)', async () => {
      asignaturasStore = [
        { id: 1, nombre: 'Español' },
        { id: 2, nombre: 'Matemáticas' }
      ];
      await expect(updateAsignatura(1, 'matemáticas')).rejects.toThrow('Ya existe una asignatura con ese nombre');
    });

    it('permite actualizar al mismo nombre con distinto case', async () => {
      asignaturasStore = [{ id: 1, nombre: 'español' }];
      await updateAsignatura(1, 'Español');
      expect(asignaturasStore[0].nombre).toBe('Español');
    });
  });

  describe('deleteAsignatura', () => {
    it('elimina una asignatura sin dependencias', async () => {
      asignaturasStore = [{ id: 1, nombre: 'Español' }];
      await deleteAsignatura(1);
      expect(asignaturasStore).toHaveLength(0);
    });

    it('rechaza si la asignatura no existe', async () => {
      await expect(deleteAsignatura(999)).rejects.toThrow('La asignatura no existe');
    });

    it('bloquea eliminación si tiene temas asociados', async () => {
      asignaturasStore = [{ id: 1, nombre: 'Español' }];
      temasStore = [{ id: 10, asignaturaId: 1, nombre: 'Verbos' }];
      await expect(deleteAsignatura(1)).rejects.toThrow(
        'No se puede eliminar una asignatura que tiene temas o ponderaciones asociadas'
      );
    });

    it('bloquea eliminación si tiene ponderaciones asociadas', async () => {
      asignaturasStore = [{ id: 1, nombre: 'Español' }];
      ponderacionesStore = [{ id: 20, materiaId: '1', areaId: '1', peso: 50 }];
      await expect(deleteAsignatura(1)).rejects.toThrow(
        'No se puede eliminar una asignatura que tiene temas o ponderaciones asociadas'
      );
    });
  });

  // ─── CRUD Agrupaciones ───

  describe('getAgrupaciones', () => {
    it('retorna array vacío cuando no hay agrupaciones', async () => {
      const result = await getAgrupaciones();
      expect(result).toEqual([]);
    });

    it('retorna todas las agrupaciones', async () => {
      agrupacionStore = [
        { id: 1, nombre: 'Lenguaje', asignaturasIds: ['1', '2'] }
      ];
      const result = await getAgrupaciones();
      expect(result).toHaveLength(1);
      expect(result[0].nombre).toBe('Lenguaje');
    });
  });

  describe('createAgrupacion', () => {
    it('crea una agrupación con datos válidos', async () => {
      const id = await createAgrupacion({ nombre: 'Lenguaje', asignaturasIds: ['1', '2'] });
      expect(id).toBe('1');
      expect(agrupacionStore[0].nombre).toBe('Lenguaje');
      expect(agrupacionStore[0].asignaturasIds).toEqual(['1', '2']);
    });

    it('rechaza nombre menor a 2 caracteres', async () => {
      await expect(
        createAgrupacion({ nombre: 'L', asignaturasIds: ['1', '2'] })
      ).rejects.toThrow('El nombre debe tener entre 2 y 80 caracteres');
    });

    it('rechaza nombre duplicado case-insensitive', async () => {
      agrupacionStore = [{ id: 1, nombre: 'Lenguaje', asignaturasIds: ['1', '2'] }];
      await expect(
        createAgrupacion({ nombre: 'lenguaje', asignaturasIds: ['3', '4'] })
      ).rejects.toThrow('Ya existe una agrupación con ese nombre');
    });

    it('rechaza menos de 2 miembros', async () => {
      await expect(
        createAgrupacion({ nombre: 'Test', asignaturasIds: ['1'] })
      ).rejects.toThrow('La agrupación debe tener entre 2 y 10 asignaturas');
    });

    it('rechaza más de 10 miembros', async () => {
      const ids = Array.from({ length: 11 }, (_, i) => String(i + 1));
      await expect(
        createAgrupacion({ nombre: 'Test', asignaturasIds: ids })
      ).rejects.toThrow('La agrupación debe tener entre 2 y 10 asignaturas');
    });

    it('rechaza asignatura que ya pertenece a otra agrupación', async () => {
      agrupacionStore = [{ id: 1, nombre: 'Lenguaje', asignaturasIds: ['1', '2'] }];
      await expect(
        createAgrupacion({ nombre: 'Ciencias', asignaturasIds: ['1', '3'] })
      ).rejects.toThrow('La asignatura ya pertenece a la agrupación "Lenguaje"');
    });
  });

  describe('updateAgrupacion', () => {
    it('actualiza el nombre de una agrupación', async () => {
      agrupacionStore = [{ id: 1, nombre: 'Lenguaje', asignaturasIds: ['1', '2'] }];
      await updateAgrupacion(1, { nombre: 'Comunicación' });
      expect(agrupacionStore[0].nombre).toBe('Comunicación');
    });

    it('actualiza los miembros de una agrupación', async () => {
      agrupacionStore = [{ id: 1, nombre: 'Lenguaje', asignaturasIds: ['1', '2'] }];
      await updateAgrupacion(1, { asignaturasIds: ['1', '2', '3'] });
      expect(agrupacionStore[0].asignaturasIds).toEqual(['1', '2', '3']);
    });

    it('rechaza si la agrupación no existe', async () => {
      await expect(updateAgrupacion(999, { nombre: 'Test' })).rejects.toThrow('La agrupación no existe');
    });

    it('rechaza nombre duplicado (excluyendo la misma)', async () => {
      agrupacionStore = [
        { id: 1, nombre: 'Lenguaje', asignaturasIds: ['1', '2'] },
        { id: 2, nombre: 'Ciencias', asignaturasIds: ['3', '4'] }
      ];
      await expect(updateAgrupacion(1, { nombre: 'ciencias' })).rejects.toThrow(
        'Ya existe una agrupación con ese nombre'
      );
    });

    it('rechaza exclusividad violada al actualizar miembros', async () => {
      agrupacionStore = [
        { id: 1, nombre: 'Lenguaje', asignaturasIds: ['1', '2'] },
        { id: 2, nombre: 'Ciencias', asignaturasIds: ['3', '4'] }
      ];
      await expect(updateAgrupacion(1, { asignaturasIds: ['3', '5'] })).rejects.toThrow(
        'La asignatura ya pertenece a la agrupación "Ciencias"'
      );
    });
  });

  describe('deleteAgrupacion', () => {
    it('elimina una agrupación existente', async () => {
      agrupacionStore = [{ id: 1, nombre: 'Lenguaje', asignaturasIds: ['1', '2'] }];
      await deleteAgrupacion(1);
      expect(agrupacionStore).toHaveLength(0);
    });

    it('rechaza si la agrupación no existe', async () => {
      await expect(deleteAgrupacion(999)).rejects.toThrow('La agrupación no existe');
    });
  });

  // ─── Cálculo de promedio ───

  describe('calcularPromedioAgrupacion', () => {
    it('retorna null si la agrupación no tiene calificaciones', async () => {
      agrupacionStore = [{ id: 1, nombre: 'Lenguaje', asignaturasIds: ['1', '2'] }];
      const resultado = await calcularPromedioAgrupacion(1, 'est-1', 'per-1');
      expect(resultado).toBeNull();
    });

    it('rechaza si la agrupación no existe', async () => {
      await expect(calcularPromedioAgrupacion(999, 'est-1', 'per-1')).rejects.toThrow(
        'La agrupación no existe'
      );
    });

    it('calcula el promedio de asignaturas con calificaciones', async () => {
      agrupacionStore = [{ id: 1, nombre: 'Lenguaje', asignaturasIds: ['1', '2'] }];
      temasStore = [
        { id: 10, asignaturaId: 1, nombre: 'Tema A' },
        { id: 20, asignaturaId: 2, nombre: 'Tema B' }
      ];
      evaluacionesStore = [
        { id: 100, temaId: 10, periodoId: 'per-1' },
        { id: 200, temaId: 20, periodoId: 'per-1' }
      ];
      calificacionesStore = [
        { evaluacionId: 100, estudianteId: 'est-1', valor: 8 },
        { evaluacionId: 200, estudianteId: 'est-1', valor: 6 }
      ];

      const resultado = await calcularPromedioAgrupacion(1, 'est-1', 'per-1');
      expect(resultado).toBe(7); // (8 + 6) / 2
    });

    it('excluye asignaturas sin calificación del cálculo', async () => {
      agrupacionStore = [{ id: 1, nombre: 'Lenguaje', asignaturasIds: ['1', '2'] }];
      temasStore = [
        { id: 10, asignaturaId: 1, nombre: 'Tema A' },
        { id: 20, asignaturaId: 2, nombre: 'Tema B' }
      ];
      evaluacionesStore = [
        { id: 100, temaId: 10, periodoId: 'per-1' },
        { id: 200, temaId: 20, periodoId: 'per-1' }
      ];
      calificacionesStore = [
        { evaluacionId: 100, estudianteId: 'est-1', valor: 8 }
        // No calificación para evaluación 200
      ];

      const resultado = await calcularPromedioAgrupacion(1, 'est-1', 'per-1');
      expect(resultado).toBe(8); // Solo la asignatura 1 tiene calificación
    });
  });
});
