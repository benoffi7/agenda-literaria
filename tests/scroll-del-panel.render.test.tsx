/**
 * B-2255 — volver de un formulario a una lista larga deja donde se estaba.
 */
import { act, cleanup, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useScrollDelPanel } from '@/components/admin/useScrollDelPanel';

let y = 0;
const scrollTo = vi.fn((_x: number, nuevo: number) => {
  y = nuevo;
});

beforeEach(() => {
  y = 0;
  scrollTo.mockClear();
  vi.useFakeTimers();
  Object.defineProperty(window, 'scrollY', { configurable: true, get: () => y });
  window.scrollTo = scrollTo as unknown as typeof window.scrollTo;
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

const bajarA = (n: number) => {
  y = n;
  window.dispatchEvent(new Event('scroll'));
};

describe('useScrollDelPanel', () => {
  it('al volver del formulario restaura la posición de la lista', () => {
    const { rerender, result } = renderHook(({ tipo }) => useScrollDelPanel(tipo), {
      initialProps: { tipo: 'lista' },
    });
    bajarA(1800);
    rerender({ tipo: 'editar' });
    // El foco al título del formulario lleva arriba: se anota al formulario, no a la lista.
    bajarA(0);
    rerender({ tipo: 'lista' });
    expect(result.current.restaurando.current).toBe(true);
    expect(scrollTo).toHaveBeenLastCalledWith(0, 1800);
  });

  it('reintenta mientras la lista todavía no es tan alta, y para al llegar', () => {
    const { rerender } = renderHook(({ tipo }) => useScrollDelPanel(tipo), {
      initialProps: { tipo: 'lista' },
    });
    bajarA(1800);
    rerender({ tipo: 'editar' });
    // La página recién montada no llega: el navegador recorta a 300.
    scrollTo.mockImplementation((_x, nuevo) => {
      y = Math.min(nuevo, 300);
    });
    rerender({ tipo: 'lista' });
    act(() => vi.advanceTimersByTime(300));
    const antes = scrollTo.mock.calls.length;
    // Terminó de leer: ahora sí entra.
    scrollTo.mockImplementation((_x, nuevo) => {
      y = nuevo;
    });
    act(() => vi.advanceTimersByTime(100));
    expect(y).toBe(1800);
    act(() => vi.advanceTimersByTime(1000));
    expect(scrollTo.mock.calls.length).toBe(antes + 1);
  });

  it('ir de una pantalla a otra sin formulario en el medio no restaura nada', () => {
    const { rerender, result } = renderHook(({ tipo }) => useScrollDelPanel(tipo), {
      initialProps: { tipo: 'lista' },
    });
    bajarA(1800);
    rerender({ tipo: 'estadisticas' });
    rerender({ tipo: 'lista' });
    expect(result.current.restaurando.current).toBe(false);
    expect(scrollTo).not.toHaveBeenCalled();
  });

  it('si la persona mueve la rueda, deja de insistir', () => {
    const { rerender } = renderHook(({ tipo }) => useScrollDelPanel(tipo), {
      initialProps: { tipo: 'lista' },
    });
    bajarA(1800);
    rerender({ tipo: 'editar' });
    scrollTo.mockImplementation(() => {
      y = 0;
    });
    rerender({ tipo: 'lista' });
    window.dispatchEvent(new Event('wheel'));
    const antes = scrollTo.mock.calls.length;
    act(() => vi.advanceTimersByTime(2000));
    expect(scrollTo.mock.calls.length).toBe(antes);
  });
});
