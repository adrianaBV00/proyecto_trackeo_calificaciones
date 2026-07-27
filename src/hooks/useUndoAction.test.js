import { renderHook, act } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { useUndoAction } from './useUndoAction.js';

describe('useUndoAction', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('inicia con showUndo en false', () => {
    const onUndo = vi.fn();
    const { result } = renderHook(() => useUndoAction(onUndo));

    expect(result.current.showUndo).toBe(false);
  });

  it('triggerUndo muestra la UI de undo', () => {
    const onUndo = vi.fn();
    const { result } = renderHook(() => useUndoAction(onUndo));

    act(() => {
      result.current.triggerUndo({ id: '123' });
    });

    expect(result.current.showUndo).toBe(true);
  });

  it('auto-dismiss oculta la UI después del timeout', () => {
    const onUndo = vi.fn();
    const { result } = renderHook(() => useUndoAction(onUndo, 3000));

    act(() => {
      result.current.triggerUndo({ id: '123' });
    });

    expect(result.current.showUndo).toBe(true);

    act(() => {
      vi.advanceTimersByTime(3000);
    });

    expect(result.current.showUndo).toBe(false);
    // onUndo NO se llama cuando expira el timer (acción queda confirmada)
    expect(onUndo).not.toHaveBeenCalled();
  });

  it('cancelUndo ejecuta onUndo con los datos y oculta la UI', () => {
    const onUndo = vi.fn();
    const { result } = renderHook(() => useUndoAction(onUndo));

    const actionData = { id: 'sticker-1', estudianteId: 'est-1' };

    act(() => {
      result.current.triggerUndo(actionData);
    });

    expect(result.current.showUndo).toBe(true);

    act(() => {
      result.current.cancelUndo();
    });

    expect(result.current.showUndo).toBe(false);
    expect(onUndo).toHaveBeenCalledTimes(1);
    expect(onUndo).toHaveBeenCalledWith(actionData);
  });

  it('cancelUndo limpia el timer para que no se ejecute después', () => {
    const onUndo = vi.fn();
    const { result } = renderHook(() => useUndoAction(onUndo, 5000));

    act(() => {
      result.current.triggerUndo({ id: '1' });
    });

    act(() => {
      result.current.cancelUndo();
    });

    // Avanzar tiempo, no debe volver a ejecutar nada
    act(() => {
      vi.advanceTimersByTime(5000);
    });

    expect(onUndo).toHaveBeenCalledTimes(1);
    expect(result.current.showUndo).toBe(false);
  });

  it('un nuevo triggerUndo reemplaza el anterior', () => {
    const onUndo = vi.fn();
    const { result } = renderHook(() => useUndoAction(onUndo, 5000));

    act(() => {
      result.current.triggerUndo({ id: 'first' });
    });

    // Avanzar 2s y disparar otro
    act(() => {
      vi.advanceTimersByTime(2000);
    });

    act(() => {
      result.current.triggerUndo({ id: 'second' });
    });

    // Cancelar (deshacer) → debe recibir los datos del segundo
    act(() => {
      result.current.cancelUndo();
    });

    expect(onUndo).toHaveBeenCalledWith({ id: 'second' });
  });

  it('usa timeout por defecto de 5000ms', () => {
    const onUndo = vi.fn();
    const { result } = renderHook(() => useUndoAction(onUndo));

    act(() => {
      result.current.triggerUndo({ id: '1' });
    });

    // A 4999ms todavía muestra
    act(() => {
      vi.advanceTimersByTime(4999);
    });
    expect(result.current.showUndo).toBe(true);

    // A 5000ms se oculta
    act(() => {
      vi.advanceTimersByTime(1);
    });
    expect(result.current.showUndo).toBe(false);
  });

  it('limpia el timer al desmontar', () => {
    const onUndo = vi.fn();
    const { result, unmount } = renderHook(() => useUndoAction(onUndo));

    act(() => {
      result.current.triggerUndo({ id: '1' });
    });

    unmount();

    // Avanzar tiempo después de desmontar no debe causar errores
    act(() => {
      vi.advanceTimersByTime(5000);
    });

    // El test pasa si no hay errores de "setState on unmounted component"
  });
});
