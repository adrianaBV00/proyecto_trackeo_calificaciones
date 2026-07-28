import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import { useSelectorAleatorio } from './useSelectorAleatorio.js';

// Mock del servicio
vi.mock('../services/modoClaseVivoService.js', () => ({
  seleccionarAleatorio: vi.fn()
}));

import { seleccionarAleatorio } from '../services/modoClaseVivoService.js';

describe('useSelectorAleatorio', () => {
  const estudianteIds = ['est-1', 'est-2', 'est-3'];

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('inicia con seleccionado null y excluidos vacío', () => {
    const { result } = renderHook(() => useSelectorAleatorio(estudianteIds));

    expect(result.current.seleccionado).toBeNull();
    expect(result.current.excluidos).toEqual([]);
    expect(result.current.rondaCompleta).toBe(false);
  });

  it('seleccionar() actualiza seleccionado y excluidos', () => {
    seleccionarAleatorio.mockReturnValue('est-2');

    const { result } = renderHook(() => useSelectorAleatorio(estudianteIds));

    act(() => {
      result.current.seleccionar();
    });

    expect(result.current.seleccionado).toBe('est-2');
    expect(result.current.excluidos).toContain('est-2');
    expect(seleccionarAleatorio).toHaveBeenCalledWith(estudianteIds, []);
  });

  it('selecciona hasta completar la ronda', () => {
    seleccionarAleatorio
      .mockReturnValueOnce('est-1')
      .mockReturnValueOnce('est-2')
      .mockReturnValueOnce('est-3');

    const { result } = renderHook(() => useSelectorAleatorio(estudianteIds));

    act(() => { result.current.seleccionar(); });
    act(() => { result.current.seleccionar(); });
    act(() => { result.current.seleccionar(); });

    expect(result.current.excluidos).toHaveLength(3);
    expect(result.current.rondaCompleta).toBe(true);
  });

  it('no selecciona cuando el servicio retorna null (ronda completa)', () => {
    seleccionarAleatorio.mockReturnValue(null);

    const { result } = renderHook(() => useSelectorAleatorio(estudianteIds));

    act(() => {
      result.current.seleccionar();
    });

    expect(result.current.seleccionado).toBeNull();
    expect(result.current.excluidos).toEqual([]);
  });

  it('reiniciarRonda() limpia el estado', () => {
    seleccionarAleatorio.mockReturnValue('est-1');

    const { result } = renderHook(() => useSelectorAleatorio(estudianteIds));

    act(() => { result.current.seleccionar(); });
    expect(result.current.seleccionado).toBe('est-1');
    expect(result.current.excluidos).toHaveLength(1);

    act(() => { result.current.reiniciarRonda(); });

    expect(result.current.seleccionado).toBeNull();
    expect(result.current.excluidos).toEqual([]);
    expect(result.current.rondaCompleta).toBe(false);
  });

  it('no hace nada si estudianteIds está vacío', () => {
    const { result } = renderHook(() => useSelectorAleatorio([]));

    act(() => {
      result.current.seleccionar();
    });

    expect(result.current.seleccionado).toBeNull();
    expect(seleccionarAleatorio).not.toHaveBeenCalled();
  });

  it('rondaCompleta es false si no hay estudiantes', () => {
    const { result } = renderHook(() => useSelectorAleatorio([]));
    expect(result.current.rondaCompleta).toBe(false);
  });
});
