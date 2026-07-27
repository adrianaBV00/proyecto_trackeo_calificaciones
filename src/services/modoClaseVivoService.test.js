import { describe, it, expect, beforeEach, vi } from 'vitest';
import { seleccionarAleatorio, guardarSesionClaseVivo } from './modoClaseVivoService.js';

// Mock Dexie database
vi.mock('../data/db.js', () => {
  const sesionesStore = [];
  const conductaStore = [];

  return {
    db: {
      sesionesClaseVivo: {
        add: vi.fn(async (sesion) => {
          sesionesStore.push(sesion);
          return sesion.id;
        }),
        toArray: vi.fn(async () => [...sesionesStore])
      },
      conductaRegistros: {
        add: vi.fn(async (registro) => {
          conductaStore.push(registro);
          return registro.id;
        })
      },
      _sesionesStore: sesionesStore,
      _conductaStore: conductaStore
    }
  };
});

describe('modoClaseVivoService', () => {
  describe('seleccionarAleatorio', () => {
    it('selecciona un estudiante de la lista disponible', () => {
      const ids = ['a', 'b', 'c', 'd'];
      const excluidos = [];
      const resultado = seleccionarAleatorio(ids, excluidos);
      expect(ids).toContain(resultado);
    });

    it('no selecciona un estudiante excluido', () => {
      const ids = ['a', 'b', 'c', 'd'];
      const excluidos = ['a', 'b', 'c'];
      const resultado = seleccionarAleatorio(ids, excluidos);
      expect(resultado).toBe('d');
    });

    it('retorna null si todos están excluidos (ronda completa)', () => {
      const ids = ['a', 'b', 'c'];
      const excluidos = ['a', 'b', 'c'];
      const resultado = seleccionarAleatorio(ids, excluidos);
      expect(resultado).toBeNull();
    });

    it('retorna null si la lista de estudiantes está vacía', () => {
      const resultado = seleccionarAleatorio([], []);
      expect(resultado).toBeNull();
    });

    it('lanza error si estudianteIds no es un array', () => {
      expect(() => seleccionarAleatorio(null, [])).toThrow('La lista de estudiantes es requerida');
    });

    it('lanza error si excluidos no es un array', () => {
      expect(() => seleccionarAleatorio(['a'], null)).toThrow('La lista de excluidos es requerida');
    });

    it('selecciona el único disponible cuando solo queda uno', () => {
      const ids = ['a', 'b', 'c'];
      const excluidos = ['a', 'c'];
      const resultado = seleccionarAleatorio(ids, excluidos);
      expect(resultado).toBe('b');
    });

    it('no repite estudiantes cuando se excluyen correctamente', () => {
      const ids = ['a', 'b', 'c', 'd', 'e'];
      const seleccionados = [];

      for (let i = 0; i < ids.length; i++) {
        const resultado = seleccionarAleatorio(ids, seleccionados);
        expect(resultado).not.toBeNull();
        expect(seleccionados).not.toContain(resultado);
        seleccionados.push(resultado);
      }

      // Después de seleccionar todos, la ronda está completa
      const final = seleccionarAleatorio(ids, seleccionados);
      expect(final).toBeNull();
    });
  });

  describe('guardarSesionClaseVivo', () => {
    beforeEach(() => {
      vi.clearAllMocks();
    });

    it('guarda una sesión con registros limitados a 10', async () => {
      const { db } = await import('../data/db.js');

      // Crear 15 registros
      const registros = Array.from({ length: 15 }, (_, i) => ({
        estudianteId: `est-${i}`,
        tipoStickerId: 'sticker-1',
        categoria: 'participacion',
        esPositivo: true,
        fechaHora: new Date().toISOString()
      }));

      const id = await guardarSesionClaseVivo(registros, 'grupo-1');

      expect(id).toBeDefined();
      expect(db.sesionesClaseVivo.add).toHaveBeenCalledTimes(1);

      const sesionGuardada = db.sesionesClaseVivo.add.mock.calls[0][0];
      expect(sesionGuardada.registros).toHaveLength(10);
      // Debe guardar los últimos 10 (del índice 5 al 14)
      expect(sesionGuardada.registros[0].estudianteId).toBe('est-5');
    });

    it('guarda menos de 10 registros si la sesión tiene pocos', async () => {
      const { db } = await import('../data/db.js');

      const registros = [
        { estudianteId: 'est-1', tipoStickerId: 'stk-1', categoria: 'participacion', esPositivo: true, fechaHora: new Date().toISOString() },
        { estudianteId: 'est-2', tipoStickerId: 'stk-1', categoria: 'conducta', esPositivo: false, fechaHora: new Date().toISOString() }
      ];

      await guardarSesionClaseVivo(registros, 'grupo-1');

      const sesionGuardada = db.sesionesClaseVivo.add.mock.calls[0][0];
      expect(sesionGuardada.registros).toHaveLength(2);
    });

    it('persiste los registros individuales en conductaRegistros', async () => {
      const { db } = await import('../data/db.js');

      const registros = [
        { estudianteId: 'est-1', tipoStickerId: 'stk-1', categoria: 'participacion', esPositivo: true, fechaHora: new Date().toISOString() },
        { estudianteId: 'est-2', tipoStickerId: 'stk-2', categoria: 'conducta', esPositivo: false, fechaHora: new Date().toISOString() }
      ];

      await guardarSesionClaseVivo(registros, 'grupo-1');

      expect(db.conductaRegistros.add).toHaveBeenCalledTimes(2);

      const primerRegistro = db.conductaRegistros.add.mock.calls[0][0];
      expect(primerRegistro.estudianteId).toBe('est-1');
      expect(primerRegistro.grupoId).toBe('grupo-1');
      expect(primerRegistro.tipoStickerId).toBe('stk-1');
      expect(primerRegistro.categoria).toBe('participacion');
    });

    it('lanza error si grupoId no se proporciona', async () => {
      await expect(guardarSesionClaseVivo([], '')).rejects.toThrow('El grupo es requerido');
    });

    it('lanza error si registrosSesion no es un array', async () => {
      await expect(guardarSesionClaseVivo(null, 'grupo-1')).rejects.toThrow('Los registros de sesión son requeridos');
    });

    it('guarda sesión con array vacío de registros sin error', async () => {
      const { db } = await import('../data/db.js');

      const id = await guardarSesionClaseVivo([], 'grupo-1');

      expect(id).toBeDefined();
      expect(db.sesionesClaseVivo.add).toHaveBeenCalledTimes(1);
      expect(db.conductaRegistros.add).not.toHaveBeenCalled();
    });

    it('incluye grupoId y fecha en la sesión guardada', async () => {
      const { db } = await import('../data/db.js');

      await guardarSesionClaseVivo([], 'grupo-abc');

      const sesionGuardada = db.sesionesClaseVivo.add.mock.calls[0][0];
      expect(sesionGuardada.grupoId).toBe('grupo-abc');
      expect(sesionGuardada.fecha).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(sesionGuardada.horaInicio).toBeDefined();
      expect(sesionGuardada.horaFin).toBeDefined();
    });

    it('no persiste registros incompletos (sin estudianteId o tipoStickerId)', async () => {
      const { db } = await import('../data/db.js');

      const registros = [
        { estudianteId: 'est-1', categoria: 'participacion' }, // sin tipoStickerId
        { tipoStickerId: 'stk-1', categoria: 'conducta' }, // sin estudianteId
        { estudianteId: 'est-3', tipoStickerId: 'stk-3', categoria: 'participacion', esPositivo: true, fechaHora: new Date().toISOString() }
      ];

      await guardarSesionClaseVivo(registros, 'grupo-1');

      // Solo el tercer registro completo se persiste en conductaRegistros
      expect(db.conductaRegistros.add).toHaveBeenCalledTimes(1);
    });
  });
});
