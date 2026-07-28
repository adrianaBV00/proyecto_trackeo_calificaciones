/**
 * Unit tests for reportePadreService — comparativo and desglosePonderaciones
 * Validates: Requirements 2.1, 2.5, 3.1, 3.4
 */

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import Dexie from 'dexie';

// Mock external dependencies that aren't relevant to this test
vi.mock('./bapService.js', () => ({
  obtenerBAPEstudiante: vi.fn(async () => ({ tieneBAP: false, activos: [] }))
}));

vi.mock('./notasService.js', () => ({
  obtenerNotasPorEstudiante: vi.fn(async () => [])
}));

// We need to mock the db import to use our test database
let testDb;

vi.mock('../data/db.js', () => ({
  get db() {
    return testDb;
  }
}));

// Mock jsPDF since we don't need PDF generation for these tests
vi.mock('jspdf', () => ({
  jsPDF: vi.fn()
}));
vi.mock('jspdf-autotable', () => ({}));

const { generarDatosReporte } = await import('./reportePadreService.js');

describe('generarDatosReporte - comparativo y desglosePonderaciones', () => {
  beforeEach(async () => {
    testDb = new Dexie('TestReportePadre');
    testDb.version(1).stores({
      estudiantes: 'id, grupoId, nombreCompleto, numeroDeLista, activo, [grupoId+numeroDeLista]',
      grupos: 'id, nombre, grado',
      cicloEscolar: 'id, grupoId, periodoId, [grupoId+periodoId]',
      temas: 'id, grupoId, nombre, asignaturaId',
      evaluaciones: 'id, temaId, nombre, fecha, periodoId',
      calificaciones: 'id, estudianteId, evaluacionId, temaId, valor, fechaRegistro, [estudianteId+temaId], [evaluacionId+estudianteId]',
      asistencias: 'id, estudianteId, grupoId, fecha, estado, [grupoId+fecha], [estudianteId+fecha]',
      conductaRegistros: 'id, estudianteId, grupoId, fechaHora, esPositivo, [grupoId+fechaHora], [estudianteId+fechaHora]',
      ponderaciones: '++id, materiaId, bimestre, areaId, peso, [materiaId+bimestre]',
      areasEvaluacion: '++id, nombre, createdAt'
    });
    await testDb.open();
  });

  afterEach(async () => {
    if (testDb) {
      testDb.close();
      await Dexie.delete('TestReportePadre');
    }
  });

  async function seedBaseData() {
    await testDb.grupos.add({ id: 'g1', nombre: '3A', grado: '3°' });
    await testDb.estudiantes.add({
      id: 'e1', grupoId: 'g1', nombreCompleto: 'Juan Pérez',
      numeroDeLista: 1, activo: true
    });
    await testDb.estudiantes.add({
      id: 'e2', grupoId: 'g1', nombreCompleto: 'María López',
      numeroDeLista: 2, activo: true
    });
    await testDb.cicloEscolar.add({
      id: 'p1', grupoId: 'g1', periodoId: 'periodo1',
      fechaInicio: '2024-09-01', fechaFin: '2024-11-30'
    });
    await testDb.temas.add({ id: 't1', grupoId: 'g1', nombre: 'Matemáticas' });
  }

  describe('comparativo (Req 2.1, 2.5)', () => {
    it('debe incluir comparativo con promedios de alumno y grupo cuando hay calificaciones', async () => {
      await seedBaseData();

      // Evaluación dentro del periodo
      await testDb.evaluaciones.add({ id: 'ev1', temaId: 't1', nombre: 'Examen 1', fecha: '2024-10-01' });
      await testDb.evaluaciones.add({ id: 'ev2', temaId: 't1', nombre: 'Examen 2', fecha: '2024-10-15' });

      // Calificaciones de Juan (e1): 8 y 9 -> promedio 8.5
      await testDb.calificaciones.add({ id: 'c1', estudianteId: 'e1', evaluacionId: 'ev1', temaId: 't1', valor: 8, fechaRegistro: '2024-10-01' });
      await testDb.calificaciones.add({ id: 'c2', estudianteId: 'e1', evaluacionId: 'ev2', temaId: 't1', valor: 9, fechaRegistro: '2024-10-15' });

      // Calificaciones de María (e2): 7 y 6 -> promedio 6.5
      await testDb.calificaciones.add({ id: 'c3', estudianteId: 'e2', evaluacionId: 'ev1', temaId: 't1', valor: 7, fechaRegistro: '2024-10-01' });
      await testDb.calificaciones.add({ id: 'c4', estudianteId: 'e2', evaluacionId: 'ev2', temaId: 't1', valor: 6, fechaRegistro: '2024-10-15' });

      const result = await generarDatosReporte('e1', 'p1');

      expect(result.comparativo).not.toBeNull();
      expect(result.comparativo.alumno).toBe(8.5); // (8+9)/2
      // Grupo promedio: (8+9+7+6)/4 = 7.5
      expect(result.comparativo.grupo).toBe(7.5);
    });

    it('debe ser null cuando el estudiante no tiene calificaciones en el periodo (Req 2.5)', async () => {
      await seedBaseData();

      // Evaluación dentro del periodo pero sin calificaciones para e1
      await testDb.evaluaciones.add({ id: 'ev1', temaId: 't1', nombre: 'Examen 1', fecha: '2024-10-01' });

      // Solo María tiene calificaciones
      await testDb.calificaciones.add({ id: 'c3', estudianteId: 'e2', evaluacionId: 'ev1', temaId: 't1', valor: 7, fechaRegistro: '2024-10-01' });

      const result = await generarDatosReporte('e1', 'p1');

      expect(result.comparativo).toBeNull();
    });

    it('debe ser null cuando no hay evaluaciones en el periodo', async () => {
      await seedBaseData();

      // Evaluación fuera del periodo
      await testDb.evaluaciones.add({ id: 'ev1', temaId: 't1', nombre: 'Examen 1', fecha: '2024-12-15' });

      const result = await generarDatosReporte('e1', 'p1');

      expect(result.comparativo).toBeNull();
    });
  });

  describe('desglosePonderaciones (Req 3.1, 3.4)', () => {
    it('debe incluir desglose cuando hay ponderaciones configuradas para el tema', async () => {
      await seedBaseData();

      // Agregar áreas de evaluación
      const areaId1 = await testDb.areasEvaluacion.add({ nombre: 'Examen', createdAt: '2024-01-01' });
      const areaId2 = await testDb.areasEvaluacion.add({ nombre: 'Tarea', createdAt: '2024-01-01' });

      // Configurar ponderaciones para t1 (Matemáticas), bimestre 1
      await testDb.ponderaciones.add({ materiaId: 't1', bimestre: 1, areaId: String(areaId1), peso: 60 });
      await testDb.ponderaciones.add({ materiaId: 't1', bimestre: 1, areaId: String(areaId2), peso: 40 });

      // Evaluaciones y calificaciones
      await testDb.evaluaciones.add({ id: 'ev1', temaId: 't1', nombre: 'Examen 1', fecha: '2024-10-01' });
      await testDb.evaluaciones.add({ id: 'ev2', temaId: 't1', nombre: 'Tarea 1', fecha: '2024-10-15' });

      await testDb.calificaciones.add({ id: 'c1', estudianteId: 'e1', evaluacionId: 'ev1', temaId: 't1', valor: 9, fechaRegistro: '2024-10-01' });
      await testDb.calificaciones.add({ id: 'c2', estudianteId: 'e1', evaluacionId: 'ev2', temaId: 't1', valor: 8, fechaRegistro: '2024-10-15' });

      const result = await generarDatosReporte('e1', 'p1');

      expect(result.desglosePonderaciones).toHaveLength(1);
      expect(result.desglosePonderaciones[0].asignatura).toBe('Matemáticas');
      expect(result.desglosePonderaciones[0].areas).toHaveLength(2);
      expect(result.desglosePonderaciones[0].areas[0].nombre).toBe('Examen');
      expect(result.desglosePonderaciones[0].areas[0].peso).toBe(60);
      expect(result.desglosePonderaciones[0].areas[1].nombre).toBe('Tarea');
      expect(result.desglosePonderaciones[0].areas[1].peso).toBe(40);
      expect(result.desglosePonderaciones[0].promedioFinal).not.toBeNull();
    });

    it('debe omitir desglose si no hay ponderaciones configuradas (Req 3.4)', async () => {
      await seedBaseData();

      // Evaluación y calificación pero sin ponderaciones
      await testDb.evaluaciones.add({ id: 'ev1', temaId: 't1', nombre: 'Examen 1', fecha: '2024-10-01' });
      await testDb.calificaciones.add({ id: 'c1', estudianteId: 'e1', evaluacionId: 'ev1', temaId: 't1', valor: 9, fechaRegistro: '2024-10-01' });

      const result = await generarDatosReporte('e1', 'p1');

      expect(result.desglosePonderaciones).toHaveLength(0);
    });

    it('debe mostrar calificacion null si no hay calificación para un área', async () => {
      await seedBaseData();

      // Áreas
      const areaId1 = await testDb.areasEvaluacion.add({ nombre: 'Examen', createdAt: '2024-01-01' });
      const areaId2 = await testDb.areasEvaluacion.add({ nombre: 'Participación', createdAt: '2024-01-01' });

      // Ponderaciones con 2 áreas
      await testDb.ponderaciones.add({ materiaId: 't1', bimestre: 1, areaId: String(areaId1), peso: 70 });
      await testDb.ponderaciones.add({ materiaId: 't1', bimestre: 1, areaId: String(areaId2), peso: 30 });

      // Solo 1 evaluación con calificación (no cubre la segunda área)
      await testDb.evaluaciones.add({ id: 'ev1', temaId: 't1', nombre: 'Examen 1', fecha: '2024-10-01' });
      await testDb.calificaciones.add({ id: 'c1', estudianteId: 'e1', evaluacionId: 'ev1', temaId: 't1', valor: 8, fechaRegistro: '2024-10-01' });

      const result = await generarDatosReporte('e1', 'p1');

      expect(result.desglosePonderaciones).toHaveLength(1);
      // First area should have a calificacion, second should be null (only 1 evaluation available for 2 areas)
      const areas = result.desglosePonderaciones[0].areas;
      expect(areas[0].calificacion).toBe(8);
      expect(areas[1].calificacion).toBeNull();
    });

    it('debe retornar array vacío de desglose si no hay temas en el grupo', async () => {
      // Seed without temas
      await testDb.grupos.add({ id: 'g1', nombre: '3A', grado: '3°' });
      await testDb.estudiantes.add({
        id: 'e1', grupoId: 'g1', nombreCompleto: 'Juan Pérez',
        numeroDeLista: 1, activo: true
      });
      await testDb.cicloEscolar.add({
        id: 'p1', grupoId: 'g1', periodoId: 'periodo1',
        fechaInicio: '2024-09-01', fechaFin: '2024-11-30'
      });

      const result = await generarDatosReporte('e1', 'p1');

      expect(result.desglosePonderaciones).toEqual([]);
      expect(result.comparativo).toBeNull();
    });
  });
});
