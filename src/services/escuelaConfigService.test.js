import { describe, it, expect } from 'vitest';
import { validarCCT } from './escuelaConfigService.js';

describe('escuelaConfigService - validarCCT', () => {
  it('retorna true para un CCT válido de 10 caracteres alfanuméricos', () => {
    expect(validarCCT('ABC1234567')).toBe(true);
  });

  it('retorna true para CCT con solo letras minúsculas', () => {
    expect(validarCCT('abcdefghij')).toBe(true);
  });

  it('retorna true para CCT con solo letras mayúsculas', () => {
    expect(validarCCT('ABCDEFGHIJ')).toBe(true);
  });

  it('retorna true para CCT con solo dígitos', () => {
    expect(validarCCT('0123456789')).toBe(true);
  });

  it('retorna true para CCT con mezcla de mayúsculas, minúsculas y dígitos', () => {
    expect(validarCCT('aB3cD4eF5g')).toBe(true);
  });

  it('retorna false para string vacío', () => {
    expect(validarCCT('')).toBe(false);
  });

  it('retorna false para string de menos de 10 caracteres', () => {
    expect(validarCCT('ABC12345')).toBe(false);
  });

  it('retorna false para string de más de 10 caracteres', () => {
    expect(validarCCT('ABC12345678')).toBe(false);
  });

  it('retorna false para string con caracteres especiales', () => {
    expect(validarCCT('ABC-12345!')).toBe(false);
  });

  it('retorna false para string con espacios', () => {
    expect(validarCCT('ABC 123456')).toBe(false);
  });

  it('retorna false para valor null', () => {
    expect(validarCCT(null)).toBe(false);
  });

  it('retorna false para valor undefined', () => {
    expect(validarCCT(undefined)).toBe(false);
  });

  it('retorna false para valor numérico', () => {
    expect(validarCCT(1234567890)).toBe(false);
  });

  it('retorna false para string con acentos', () => {
    expect(validarCCT('ABCDéFGHIJ')).toBe(false);
  });

  it('retorna false para string con ñ', () => {
    expect(validarCCT('ABCDñFGHIJ')).toBe(false);
  });
});
