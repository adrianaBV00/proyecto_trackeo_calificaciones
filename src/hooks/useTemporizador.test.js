import { renderHook, act } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { useTemporizador } from './useTemporizador.js';

describe('useTemporizador', () => {
  let rafCallbacks;
  let rafId;
  let originalRaf;
  let originalCaf;

  beforeEach(() => {
    rafCallbacks = [];
    rafId = 0;

    originalRaf = globalThis.requestAnimationFrame;
    originalCaf = globalThis.cancelAnimationFrame;

    globalThis.requestAnimationFrame = vi.fn((cb) => {
      const id = ++rafId;
      rafCallbacks.push({ id, cb });
      return id;
    });

    globalThis.cancelAnimationFrame = vi.fn((id) => {
      rafCallbacks = rafCallbacks.filter((item) => item.id !== id);
    });
  });

  afterEach(() => {
    globalThis.requestAnimationFrame = originalRaf;
    globalThis.cancelAnimationFrame = originalCaf;
  });

  /**
   * Helper para simular frames de requestAnimationFrame con un timestamp dado.
   */
  function flushFrames(timestamp) {
    const callbacks = [...rafCallbacks];
    rafCallbacks = [];
    callbacks.forEach(({ cb }) => cb(timestamp));
  }

  it('inicializa con los segundos correspondientes a la duración en minutos', () => {
    const { result } = renderHook(() => useTemporizador(5));

    expect(result.current.segundosRestantes).toBe(300); // 5 * 60
    expect(result.current.isRunning).toBe(false);
  });

  it('clampea la duración al rango 1-60 minutos', () => {
    const { result: low } = renderHook(() => useTemporizador(0));
    expect(low.current.segundosRestantes).toBe(60); // min 1 minuto

    const { result: high } = renderHook(() => useTemporizador(100));
    expect(high.current.segundosRestantes).toBe(3600); // max 60 minutos
  });

  it('iniciar activa el cronómetro', () => {
    const { result } = renderHook(() => useTemporizador(1));

    act(() => {
      result.current.iniciar();
    });

    expect(result.current.isRunning).toBe(true);
    expect(globalThis.requestAnimationFrame).toHaveBeenCalled();
  });

  it('decrementa los segundos conforme pasa el tiempo', () => {
    const { result } = renderHook(() => useTemporizador(1));

    act(() => {
      result.current.iniciar();
    });

    // Simular primer frame a t=0 (establece lastTimestamp)
    act(() => {
      flushFrames(0);
    });

    // Simular frame a t=1500ms (1.5 segundos después)
    act(() => {
      flushFrames(1500);
    });

    // Debe haber decrementado 1 segundo (se acumula residual de 500ms)
    expect(result.current.segundosRestantes).toBe(59);
  });

  it('pausar detiene el cronómetro', () => {
    const { result } = renderHook(() => useTemporizador(1));

    act(() => {
      result.current.iniciar();
    });

    act(() => {
      flushFrames(0);
    });

    act(() => {
      flushFrames(2000);
    });

    act(() => {
      result.current.pausar();
    });

    expect(result.current.isRunning).toBe(false);
    expect(result.current.segundosRestantes).toBe(58); // decrementó 2s
  });

  it('reiniciar vuelve a la duración original sin minutos', () => {
    const { result } = renderHook(() => useTemporizador(2));

    act(() => {
      result.current.iniciar();
    });

    act(() => {
      flushFrames(0);
    });

    act(() => {
      flushFrames(5000);
    });

    act(() => {
      result.current.reiniciar();
    });

    expect(result.current.segundosRestantes).toBe(120); // 2 * 60
    expect(result.current.isRunning).toBe(false);
  });

  it('reiniciar con nuevo valor establece nueva duración', () => {
    const { result } = renderHook(() => useTemporizador(5));

    act(() => {
      result.current.reiniciar(10);
    });

    expect(result.current.segundosRestantes).toBe(600); // 10 * 60
    expect(result.current.isRunning).toBe(false);
  });

  it('reiniciar clampea el nuevo valor al rango 1-60', () => {
    const { result } = renderHook(() => useTemporizador(5));

    act(() => {
      result.current.reiniciar(0);
    });
    expect(result.current.segundosRestantes).toBe(60); // min 1 minuto

    act(() => {
      result.current.reiniciar(99);
    });
    expect(result.current.segundosRestantes).toBe(3600); // max 60 minutos
  });

  it('llama a onFinalizar cuando llega a 0 y se detiene automáticamente', () => {
    const callbackFin = vi.fn();
    const { result } = renderHook(() => useTemporizador(1));

    act(() => {
      result.current.onFinalizar(callbackFin);
    });

    act(() => {
      result.current.iniciar();
    });

    // Primer frame establece timestamp base
    act(() => {
      flushFrames(0);
    });

    // Simular 60 segundos de golpe
    act(() => {
      flushFrames(60000);
    });

    expect(result.current.segundosRestantes).toBe(0);
    expect(result.current.isRunning).toBe(false);
    expect(callbackFin).toHaveBeenCalledTimes(1);
  });

  it('no inicia si ya está corriendo', () => {
    const { result } = renderHook(() => useTemporizador(1));

    act(() => {
      result.current.iniciar();
    });

    const callCount = globalThis.requestAnimationFrame.mock.calls.length;

    act(() => {
      result.current.iniciar(); // segunda llamada
    });

    // No debe haber programado otro RAF
    expect(globalThis.requestAnimationFrame.mock.calls.length).toBe(callCount);
  });

  it('no inicia si los segundos son 0', () => {
    const { result } = renderHook(() => useTemporizador(1));

    // Simular que llegó a 0
    act(() => {
      result.current.iniciar();
    });
    act(() => {
      flushFrames(0);
    });
    act(() => {
      flushFrames(60000);
    });

    expect(result.current.segundosRestantes).toBe(0);

    const callCount = globalThis.requestAnimationFrame.mock.calls.length;

    act(() => {
      result.current.iniciar();
    });

    // No debe haber programado nuevo RAF
    expect(globalThis.requestAnimationFrame.mock.calls.length).toBe(callCount);
  });

  it('cancela requestAnimationFrame al desmontar', () => {
    const { result, unmount } = renderHook(() => useTemporizador(1));

    act(() => {
      result.current.iniciar();
    });

    unmount();

    expect(globalThis.cancelAnimationFrame).toHaveBeenCalled();
  });

  it('maneja valores no numéricos como 1 minuto', () => {
    const { result } = renderHook(() => useTemporizador(NaN));
    expect(result.current.segundosRestantes).toBe(60); // fallback a 1 minuto
  });
});
