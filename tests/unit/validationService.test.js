import { describe, it, expect } from 'vitest';
import {
  ValidationError,
  validateGrade,
  validateStudentName,
  validateGroupName,
  validateGrado,
  validateListNumber,
  validateWeight,
  validateWeightSum,
  validateFile,
  validateTopicName,
  validateEvaluationName,
  validateEventName
} from '../../src/services/validationService.js';

describe('ValidationError', () => {
  it('debe crear un error con campo, mensaje y valor', () => {
    const error = new ValidationError('grade', 'Valor inválido', 15);
    expect(error).toBeInstanceOf(Error);
    expect(error.name).toBe('ValidationError');
    expect(error.field).toBe('grade');
    expect(error.message).toBe('Valor inválido');
    expect(error.value).toBe(15);
  });

  it('debe preservar valores null y undefined', () => {
    const error = new ValidationError('name', 'Campo requerido', null);
    expect(error.value).toBeNull();
  });
});

describe('validateGrade', () => {
  it('debe aceptar enteros entre 0 y 10', () => {
    for (let i = 0; i <= 10; i++) {
      expect(validateGrade(i)).toEqual({ valid: true });
    }
  });

  it('debe aceptar valores decimales entre 0 y 10', () => {
    expect(validateGrade(5.5)).toEqual({ valid: true });
    expect(validateGrade(7.5)).toEqual({ valid: true });
    expect(validateGrade(9.9)).toEqual({ valid: true });
  });

  it('debe rechazar valores negativos', () => {
    expect(validateGrade(-1)).toEqual({
      valid: false,
      error: 'Se requiere un número entre 0 y 10'
    });
  });

  it('debe rechazar valores mayores a 10', () => {
    expect(validateGrade(11)).toEqual({
      valid: false,
      error: 'Se requiere un número entre 0 y 10'
    });
  });

  it('debe rechazar valores no numéricos', () => {
    expect(validateGrade('abc')).toEqual({
      valid: false,
      error: 'Se requiere un número entre 0 y 10'
    });
  });

  it('debe rechazar null y undefined', () => {
    expect(validateGrade(null).valid).toBe(false);
    expect(validateGrade(undefined).valid).toBe(false);
  });

  it('debe rechazar booleanos', () => {
    expect(validateGrade(true).valid).toBe(false);
    expect(validateGrade(false).valid).toBe(false);
  });
});

describe('validateStudentName', () => {
  it('debe aceptar nombres válidos', () => {
    expect(validateStudentName('Juan Pérez')).toEqual({ valid: true });
  });

  it('debe rechazar nombres vacíos', () => {
    expect(validateStudentName('')).toEqual({
      valid: false,
      error: 'El nombre no debe estar vacío y debe tener máximo 100 caracteres'
    });
  });

  it('debe rechazar nombres con solo espacios', () => {
    expect(validateStudentName('   ')).toEqual({
      valid: false,
      error: 'El nombre no debe estar vacío y debe tener máximo 100 caracteres'
    });
  });

  it('debe rechazar nombres mayores a 100 caracteres', () => {
    const longName = 'A'.repeat(101);
    expect(validateStudentName(longName)).toEqual({
      valid: false,
      error: 'El nombre no debe estar vacío y debe tener máximo 100 caracteres'
    });
  });

  it('debe aceptar nombres de exactamente 100 caracteres', () => {
    const name = 'A'.repeat(100);
    expect(validateStudentName(name)).toEqual({ valid: true });
  });
});

describe('validateGroupName', () => {
  it('debe aceptar nombres válidos de grupo', () => {
    expect(validateGroupName('Grupo A')).toEqual({ valid: true });
  });

  it('debe rechazar nombres vacíos', () => {
    expect(validateGroupName('')).toEqual({
      valid: false,
      error: 'El nombre del grupo debe tener entre 1 y 50 caracteres'
    });
  });

  it('debe rechazar nombres mayores a 50 caracteres', () => {
    const longName = 'A'.repeat(51);
    expect(validateGroupName(longName)).toEqual({
      valid: false,
      error: 'El nombre del grupo debe tener entre 1 y 50 caracteres'
    });
  });

  it('debe aceptar nombres de exactamente 50 caracteres', () => {
    const name = 'A'.repeat(50);
    expect(validateGroupName(name)).toEqual({ valid: true });
  });
});

describe('validateGrado', () => {
  it('debe aceptar grados válidos del 1° al 6°', () => {
    const grados = ['1°', '2°', '3°', '4°', '5°', '6°'];
    grados.forEach(grado => {
      expect(validateGrado(grado)).toEqual({ valid: true });
    });
  });

  it('debe rechazar grados inválidos', () => {
    expect(validateGrado('7°')).toEqual({
      valid: false,
      error: 'El grado debe ser entre 1° y 6°'
    });
    expect(validateGrado('0°')).toEqual({
      valid: false,
      error: 'El grado debe ser entre 1° y 6°'
    });
    expect(validateGrado('primero')).toEqual({
      valid: false,
      error: 'El grado debe ser entre 1° y 6°'
    });
  });
});

describe('validateListNumber', () => {
  it('debe aceptar números de lista válidos (1-50)', () => {
    expect(validateListNumber(1)).toEqual({ valid: true });
    expect(validateListNumber(25)).toEqual({ valid: true });
    expect(validateListNumber(50)).toEqual({ valid: true });
  });

  it('debe rechazar números fuera de rango', () => {
    expect(validateListNumber(0).valid).toBe(false);
    expect(validateListNumber(51).valid).toBe(false);
  });

  it('debe rechazar números decimales', () => {
    expect(validateListNumber(1.5).valid).toBe(false);
  });

  it('debe detectar números duplicados', () => {
    expect(validateListNumber(5, [1, 2, 3, 4, 5])).toEqual({
      valid: false,
      error: 'El número de lista ya está en uso'
    });
  });

  it('debe aceptar números que no estén en uso', () => {
    expect(validateListNumber(6, [1, 2, 3, 4, 5])).toEqual({ valid: true });
  });
});

describe('validateWeight', () => {
  it('debe aceptar ponderaciones válidas (1-100)', () => {
    expect(validateWeight(1)).toEqual({ valid: true });
    expect(validateWeight(50)).toEqual({ valid: true });
    expect(validateWeight(100)).toEqual({ valid: true });
  });

  it('debe aceptar null (sin ponderación)', () => {
    expect(validateWeight(null)).toEqual({ valid: true });
  });

  it('debe aceptar undefined (sin ponderación)', () => {
    expect(validateWeight(undefined)).toEqual({ valid: true });
  });

  it('debe rechazar valores fuera de rango', () => {
    expect(validateWeight(0).valid).toBe(false);
    expect(validateWeight(101).valid).toBe(false);
  });

  it('debe rechazar valores no numéricos', () => {
    expect(validateWeight('abc').valid).toBe(false);
  });
});

describe('validateWeightSum', () => {
  it('debe aceptar sumas iguales a 100', () => {
    const result = validateWeightSum([30, 30, 40]);
    expect(result.valid).toBe(true);
    expect(result.exceeded).toBe(false);
    expect(result.remaining).toBe(0);
  });

  it('debe bloquear sumas mayores a 100', () => {
    const result = validateWeightSum([50, 60]);
    expect(result.valid).toBe(false);
    expect(result.exceeded).toBe(true);
    expect(result.remaining).toBe(0);
    expect(result.message).toContain('excede');
  });

  it('debe informar el resto cuando la suma es menor a 100', () => {
    const result = validateWeightSum([20, 30]);
    expect(result.valid).toBe(true);
    expect(result.exceeded).toBe(false);
    expect(result.remaining).toBe(50);
    expect(result.message).toContain('50%');
  });
});

describe('validateFile', () => {
  it('debe aceptar imágenes PNG válidas', () => {
    const file = { name: 'photo.png', type: 'image/png', size: 5 * 1024 * 1024 };
    expect(validateFile(file, 'image')).toEqual({ valid: true });
  });

  it('debe aceptar imágenes JPG válidas', () => {
    const file = { name: 'photo.jpg', type: 'image/jpeg', size: 5 * 1024 * 1024 };
    expect(validateFile(file, 'image')).toEqual({ valid: true });
  });

  it('debe rechazar imágenes mayores a 10MB', () => {
    const file = { name: 'photo.png', type: 'image/png', size: 11 * 1024 * 1024 };
    expect(validateFile(file, 'image')).toEqual({
      valid: false,
      error: 'El archivo debe ser PNG o JPG de máximo 10MB'
    });
  });

  it('debe rechazar formatos de imagen no válidos', () => {
    const file = { name: 'photo.gif', type: 'image/gif', size: 1 * 1024 * 1024 };
    expect(validateFile(file, 'image')).toEqual({
      valid: false,
      error: 'El archivo debe ser PNG o JPG de máximo 10MB'
    });
  });

  it('debe aceptar PDF válidos', () => {
    const file = { name: 'doc.pdf', type: 'application/pdf', size: 5 * 1024 * 1024, pages: 3 };
    expect(validateFile(file, 'pdf')).toEqual({ valid: true });
  });

  it('debe rechazar PDF con más de 5 páginas', () => {
    const file = { name: 'doc.pdf', type: 'application/pdf', size: 5 * 1024 * 1024, pages: 6 };
    expect(validateFile(file, 'pdf')).toEqual({
      valid: false,
      error: 'El archivo debe ser PDF de máximo 10MB y 5 páginas'
    });
  });

  it('debe rechazar PDF mayores a 10MB', () => {
    const file = { name: 'doc.pdf', type: 'application/pdf', size: 11 * 1024 * 1024, pages: 2 };
    expect(validateFile(file, 'pdf')).toEqual({
      valid: false,
      error: 'El archivo debe ser PDF de máximo 10MB y 5 páginas'
    });
  });

  it('debe rechazar archivos null', () => {
    expect(validateFile(null, 'image')).toEqual({
      valid: false,
      error: 'No se proporcionó un archivo'
    });
  });
});

describe('validateTopicName', () => {
  it('debe aceptar nombres válidos de tema', () => {
    expect(validateTopicName('Matemáticas')).toEqual({ valid: true });
  });

  it('debe rechazar nombres vacíos', () => {
    expect(validateTopicName('').valid).toBe(false);
  });

  it('debe rechazar nombres mayores a 100 caracteres', () => {
    expect(validateTopicName('A'.repeat(101)).valid).toBe(false);
  });
});

describe('validateEvaluationName', () => {
  it('debe aceptar nombres válidos de evaluación', () => {
    expect(validateEvaluationName('Examen parcial 1')).toEqual({ valid: true });
  });

  it('debe rechazar nombres vacíos', () => {
    expect(validateEvaluationName('').valid).toBe(false);
  });

  it('debe rechazar nombres mayores a 100 caracteres', () => {
    expect(validateEvaluationName('A'.repeat(101)).valid).toBe(false);
  });
});

describe('validateEventName', () => {
  it('debe aceptar nombres válidos de evento', () => {
    expect(validateEventName('Entrega proyecto final')).toEqual({ valid: true });
  });

  it('debe rechazar nombres vacíos', () => {
    expect(validateEventName('').valid).toBe(false);
  });

  it('debe rechazar nombres mayores a 100 caracteres', () => {
    expect(validateEventName('A'.repeat(101)).valid).toBe(false);
  });
});
