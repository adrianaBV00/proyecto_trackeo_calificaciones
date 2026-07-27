import { describe, it, expect } from 'vitest';
import {
  normalizeName,
  levenshteinDistance,
  findSimilarNames,
  parseGradeCommand,
  parseAttendanceCommand
} from '../../src/services/voiceService.js';

const mockStudents = [
  { id: '1', nombre: 'María García' },
  { id: '2', nombre: 'José López' },
  { id: '3', nombre: 'Ana Martínez' },
  { id: '4', nombre: 'Carlos Pérez' },
  { id: '5', nombre: 'Lucía Hernández' }
];

describe('normalizeName', () => {
  it('convierte a minúsculas', () => {
    expect(normalizeName('MARÍA')).toBe('maria');
  });

  it('elimina acentos y diacríticos', () => {
    expect(normalizeName('José')).toBe('jose');
    expect(normalizeName('García')).toBe('garcia');
    expect(normalizeName('Martínez')).toBe('martinez');
    expect(normalizeName('Pérez')).toBe('perez');
  });

  it('elimina espacios al inicio y final', () => {
    expect(normalizeName('  Ana  ')).toBe('ana');
  });

  it('maneja cadena vacía', () => {
    expect(normalizeName('')).toBe('');
  });

  it('maneja texto sin diacríticos', () => {
    expect(normalizeName('Carlos')).toBe('carlos');
  });
});

describe('levenshteinDistance', () => {
  it('retorna 0 para cadenas idénticas', () => {
    expect(levenshteinDistance('hola', 'hola')).toBe(0);
  });

  it('retorna longitud de la otra cadena cuando una está vacía', () => {
    expect(levenshteinDistance('', 'abc')).toBe(3);
    expect(levenshteinDistance('abc', '')).toBe(3);
  });

  it('calcula distancia de una sustitución', () => {
    expect(levenshteinDistance('gato', 'pato')).toBe(1);
  });

  it('calcula distancia de una inserción', () => {
    expect(levenshteinDistance('casa', 'casas')).toBe(1);
  });

  it('calcula distancia de una eliminación', () => {
    expect(levenshteinDistance('casas', 'casa')).toBe(1);
  });

  it('calcula distancia para cadenas completamente diferentes', () => {
    expect(levenshteinDistance('abc', 'xyz')).toBe(3);
  });

  it('retorna 0 para dos cadenas vacías', () => {
    expect(levenshteinDistance('', '')).toBe(0);
  });
});

describe('findSimilarNames', () => {
  it('encuentra coincidencia exacta con similitud 1', () => {
    const results = findSimilarNames('María García', mockStudents);
    expect(results.length).toBeGreaterThan(0);
    expect(results[0].student.id).toBe('1');
    expect(results[0].similarity).toBe(1);
  });

  it('encuentra coincidencias sin acentos', () => {
    const results = findSimilarNames('Maria Garcia', mockStudents);
    expect(results.length).toBeGreaterThan(0);
    expect(results[0].student.id).toBe('1');
    expect(results[0].similarity).toBe(1);
  });

  it('retorna máximo 3 sugerencias por defecto', () => {
    const manyStudents = [
      { id: '1', nombre: 'Carlos A' },
      { id: '2', nombre: 'Carlos B' },
      { id: '3', nombre: 'Carlos C' },
      { id: '4', nombre: 'Carlos D' },
      { id: '5', nombre: 'Carlos E' }
    ];
    const results = findSimilarNames('Carlos', manyStudents);
    expect(results.length).toBeLessThanOrEqual(3);
  });

  it('filtra resultados con similitud <= 0.4', () => {
    const results = findSimilarNames('zzzzzzzzz', mockStudents);
    expect(results.length).toBe(0);
  });

  it('ordena por similitud descendente', () => {
    const results = findSimilarNames('Maria', mockStudents);
    for (let i = 1; i < results.length; i++) {
      expect(results[i - 1].similarity).toBeGreaterThanOrEqual(results[i].similarity);
    }
  });

  it('retorna array vacío para nombre vacío', () => {
    expect(findSimilarNames('', mockStudents)).toEqual([]);
  });

  it('retorna array vacío para lista de estudiantes vacía', () => {
    expect(findSimilarNames('María', [])).toEqual([]);
  });

  it('acepta maxSuggestions personalizado', () => {
    const manyStudents = [
      { id: '1', nombre: 'Carlos A' },
      { id: '2', nombre: 'Carlos B' },
      { id: '3', nombre: 'Carlos C' },
      { id: '4', nombre: 'Carlos D' }
    ];
    const results = findSimilarNames('Carlos', manyStudents, 2);
    expect(results.length).toBeLessThanOrEqual(2);
  });
});

describe('parseGradeCommand', () => {
  it('parsea formato "[nombre] [calificación]" correctamente', () => {
    const result = parseGradeCommand('María García 8', mockStudents);
    expect(result).not.toBeNull();
    expect(result.student.id).toBe('1');
    expect(result.grade).toBe(8);
    expect(result.confidence).toBe(1.0);
  });

  it('acepta calificación 0', () => {
    const result = parseGradeCommand('José López 0', mockStudents);
    expect(result).not.toBeNull();
    expect(result.grade).toBe(0);
  });

  it('acepta calificación 10', () => {
    const result = parseGradeCommand('Ana Martínez 10', mockStudents);
    expect(result).not.toBeNull();
    expect(result.grade).toBe(10);
  });

  it('retorna null para calificación fuera de rango', () => {
    expect(parseGradeCommand('María García 11', mockStudents)).toBeNull();
    expect(parseGradeCommand('María García -1', mockStudents)).toBeNull();
  });

  it('acepta calificación decimal válida', () => {
    const result = parseGradeCommand('María García 7.5', mockStudents);
    expect(result).not.toBeNull();
    expect(result.grade).toBe(7.5);
    expect(result.student.id).toBe('1');
  });

  it('retorna null para transcript vacío', () => {
    expect(parseGradeCommand('', mockStudents)).toBeNull();
    expect(parseGradeCommand(null, mockStudents)).toBeNull();
  });

  it('retorna null para una sola palabra', () => {
    expect(parseGradeCommand('8', mockStudents)).toBeNull();
  });

  it('retorna null si no encuentra coincidencia', () => {
    expect(parseGradeCommand('Nombre Inexistente 5', mockStudents)).toBeNull();
  });

  it('encuentra coincidencia fonética con confidence < 1', () => {
    const result = parseGradeCommand('Maria Garsia 7', mockStudents);
    expect(result).not.toBeNull();
    expect(result.student.id).toBe('1');
    expect(result.confidence).toBeLessThan(1.0);
    expect(result.confidence).toBeGreaterThan(0.4);
  });
});

describe('parseAttendanceCommand', () => {
  it('parsea formato "[nombre] presente" correctamente', () => {
    const result = parseAttendanceCommand('María García presente', mockStudents);
    expect(result).not.toBeNull();
    expect(result.student.id).toBe('1');
    expect(result.status).toBe('presente');
    expect(result.isBulk).toBe(false);
  });

  it('parsea formato "[nombre] ausente"', () => {
    const result = parseAttendanceCommand('José López ausente', mockStudents);
    expect(result).not.toBeNull();
    expect(result.student.id).toBe('2');
    expect(result.status).toBe('ausente');
    expect(result.isBulk).toBe(false);
  });

  it('parsea formato "[nombre] retardo"', () => {
    const result = parseAttendanceCommand('Carlos Pérez retardo', mockStudents);
    expect(result).not.toBeNull();
    expect(result.student.id).toBe('4');
    expect(result.status).toBe('retardo');
    expect(result.isBulk).toBe(false);
  });

  it('parsea "TODOS presente" para asistencia grupal', () => {
    const result = parseAttendanceCommand('TODOS presente', mockStudents);
    expect(result).not.toBeNull();
    expect(result.student).toBeNull();
    expect(result.status).toBe('presente');
    expect(result.isBulk).toBe(true);
  });

  it('parsea "todos ausente" en minúsculas', () => {
    const result = parseAttendanceCommand('todos ausente', mockStudents);
    expect(result).not.toBeNull();
    expect(result.student).toBeNull();
    expect(result.status).toBe('ausente');
    expect(result.isBulk).toBe(true);
  });

  it('parsea "Todos retardo" con capitalización mixta', () => {
    const result = parseAttendanceCommand('Todos retardo', mockStudents);
    expect(result).not.toBeNull();
    expect(result.isBulk).toBe(true);
    expect(result.status).toBe('retardo');
  });

  it('retorna null para status inválido', () => {
    expect(parseAttendanceCommand('María García tarde', mockStudents)).toBeNull();
  });

  it('retorna null para transcript vacío', () => {
    expect(parseAttendanceCommand('', mockStudents)).toBeNull();
    expect(parseAttendanceCommand(null, mockStudents)).toBeNull();
  });

  it('retorna null para una sola palabra', () => {
    expect(parseAttendanceCommand('presente', mockStudents)).toBeNull();
  });
});
