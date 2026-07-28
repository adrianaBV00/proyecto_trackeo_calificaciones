import { describe, it, expect } from 'vitest';
import {
  TEMPLATES_SEP,
  clasificarNivelSEP,
  generarRecomendacion,
  obtenerSugerenciaTemplate
} from './templateRecomendacionesService.js';

describe('templateRecomendacionesService', () => {
  describe('TEMPLATES_SEP', () => {
    it('tiene templates para los 4 niveles SEP', () => {
      expect(TEMPLATES_SEP).toHaveProperty('IV');
      expect(TEMPLATES_SEP).toHaveProperty('III');
      expect(TEMPLATES_SEP).toHaveProperty('II');
      expect(TEMPLATES_SEP).toHaveProperty('I');
    });

    it('cada template contiene el placeholder {nombre}', () => {
      for (const nivel of ['IV', 'III', 'II', 'I']) {
        expect(TEMPLATES_SEP[nivel]).toContain('{nombre}');
      }
    });

    it('templates II y I contienen el placeholder {asignaturas}', () => {
      expect(TEMPLATES_SEP['II']).toContain('{asignaturas}');
      expect(TEMPLATES_SEP['I']).toContain('{asignaturas}');
    });
  });

  describe('clasificarNivelSEP', () => {
    it('clasifica promedio 10 como nivel IV', () => {
      expect(clasificarNivelSEP(10)).toBe('IV');
    });

    it('clasifica promedios 8-9 como nivel III', () => {
      expect(clasificarNivelSEP(8)).toBe('III');
      expect(clasificarNivelSEP(8.5)).toBe('III');
      expect(clasificarNivelSEP(9)).toBe('III');
      expect(clasificarNivelSEP(9.9)).toBe('III');
    });

    it('clasifica promedios 6-7 como nivel II', () => {
      expect(clasificarNivelSEP(6)).toBe('II');
      expect(clasificarNivelSEP(6.5)).toBe('II');
      expect(clasificarNivelSEP(7)).toBe('II');
      expect(clasificarNivelSEP(7.9)).toBe('II');
    });

    it('clasifica promedios ≤5 como nivel I', () => {
      expect(clasificarNivelSEP(5)).toBe('I');
      expect(clasificarNivelSEP(4)).toBe('I');
      expect(clasificarNivelSEP(0)).toBe('I');
      expect(clasificarNivelSEP(3.5)).toBe('I');
    });
  });

  describe('generarRecomendacion', () => {
    it('genera texto para nivel IV con nombre del alumno', () => {
      const texto = generarRecomendacion('IV', 'María López', []);
      expect(texto).toContain('María López');
      expect(texto).toContain('excelente desempeño');
    });

    it('genera texto para nivel III con nombre y áreas', () => {
      const texto = generarRecomendacion('III', 'Juan Pérez', ['Matemáticas']);
      expect(texto).toContain('Juan Pérez');
      expect(texto).toContain('Matemáticas');
    });

    it('genera texto para nivel II con áreas de oportunidad', () => {
      const texto = generarRecomendacion('II', 'Ana García', ['Español', 'Ciencias']);
      expect(texto).toContain('Ana García');
      expect(texto).toContain('Español');
      expect(texto).toContain('áreas de oportunidad');
    });

    it('genera texto para nivel I con solicitud de reunión', () => {
      const texto = generarRecomendacion('I', 'Pedro Martínez', ['Matemáticas', 'Historia']);
      expect(texto).toContain('Pedro Martínez');
      expect(texto).toContain('Matemáticas');
      expect(texto).toContain('reunión');
    });

    it('usa texto por defecto cuando areasMejora está vacío', () => {
      const texto = generarRecomendacion('II', 'Ana', []);
      expect(texto).toContain('las materias asignadas');
    });

    it('nunca excede 500 caracteres', () => {
      const nombreLargo = 'A'.repeat(100);
      const areasLargas = Array.from({ length: 10 }, (_, i) => 'Asignatura' + 'X'.repeat(90));
      const texto = generarRecomendacion('I', nombreLargo, areasLargas);
      expect(texto.length).toBeLessThanOrEqual(500);
    });

    it('para nivel II con áreas no vacías, incluye la primera asignatura', () => {
      const texto = generarRecomendacion('II', 'Carlos', ['Matemáticas', 'Español']);
      expect(texto).toContain('Matemáticas');
    });

    it('para nivel I con áreas no vacías, incluye la primera asignatura', () => {
      const texto = generarRecomendacion('I', 'Laura', ['Historia']);
      expect(texto).toContain('Historia');
    });

    it('usa "el alumno" cuando nombreAlumno es vacío o null', () => {
      const texto1 = generarRecomendacion('IV', '', []);
      expect(texto1).toContain('el alumno');

      const texto2 = generarRecomendacion('IV', null, []);
      expect(texto2).toContain('el alumno');
    });
  });

  describe('obtenerSugerenciaTemplate', () => {
    it('retorna nivelSEP y texto para promedio 10', () => {
      const resultado = obtenerSugerenciaTemplate(10, 'María', []);
      expect(resultado.nivelSEP).toBe('IV');
      expect(resultado.texto).toContain('María');
      expect(resultado.texto.length).toBeGreaterThan(0);
    });

    it('retorna nivel III para promedio 8.5', () => {
      const resultado = obtenerSugerenciaTemplate(8.5, 'Juan', ['Inglés']);
      expect(resultado.nivelSEP).toBe('III');
      expect(resultado.texto).toContain('Juan');
    });

    it('retorna nivel II para promedio 7', () => {
      const resultado = obtenerSugerenciaTemplate(7, 'Ana', ['Matemáticas']);
      expect(resultado.nivelSEP).toBe('II');
      expect(resultado.texto).toContain('Matemáticas');
    });

    it('retorna nivel I para promedio 4', () => {
      const resultado = obtenerSugerenciaTemplate(4, 'Pedro', ['Español', 'Historia']);
      expect(resultado.nivelSEP).toBe('I');
      expect(resultado.texto).toContain('Español');
    });

    it('el texto nunca excede 500 caracteres', () => {
      const resultado = obtenerSugerenciaTemplate(5, 'A'.repeat(100), Array.from({ length: 10 }, () => 'X'.repeat(100)));
      expect(resultado.texto.length).toBeLessThanOrEqual(500);
    });
  });
});
