/** @fileoverview Проверка локального drag без промежуточного изменения общей раскладки и лишних рендеров. */
import { act, renderHook } from '@testing-library/react';
import type { PointerEvent } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { useCanvasNodeDrag } from './use-canvas-node-drag';

/**
 * Создаёт минимальный указатель с захватом на одном элементе.
 * @param element - Перемещаемая карточка.
 * @param x - Координата указателя по X.
 * @param y - Координата указателя по Y.
 * @returns Событие для проверяемых обработчиков.
 */
function pointer(element: HTMLElement, x: number, y: number): PointerEvent<HTMLElement> {
  return { currentTarget: element, button: 0, pointerId: 1, clientX: x, clientY: y,
    stopPropagation: vi.fn() } as unknown as PointerEvent<HTMLElement>;
}

describe('локальный drag карточки', () => {
  it('сохраняет границу области проекта и не считает ограниченный drag кликом', () => {
    const element = document.createElement('button');
    element.setPointerCapture = vi.fn(); element.releasePointerCapture = vi.fn();
    const onMove = vi.fn(); const onSelect = vi.fn();
    const { result } = renderHook(() => useCanvasNodeDrag({ left: 0, top: 128 }, 1, onMove, onSelect, { left: 0, top: 128 }));
    act(() => result.current.onPointerDown(pointer(element, 100, 100)));
    act(() => result.current.onPointerMove(pointer(element, 0, 0)));
    act(() => result.current.onPointerUp(pointer(element, 0, 0)));
    expect(onMove).toHaveBeenCalledExactlyOnceWith({ left: 0, top: 128 }, true);
    expect(onSelect).not.toHaveBeenCalled();
  });
  it('фиксирует только итоговую позицию и сохраняет масштаб начала жеста', () => {
    const element = document.createElement('button');
    element.setPointerCapture = vi.fn(); element.releasePointerCapture = vi.fn();
    const onMove = vi.fn(); const onSelect = vi.fn(); let renders = 0;
    const { result, rerender } = renderHook(({ scale }) => {
      renders += 1;
      return useCanvasNodeDrag({ left: 20, top: 30 }, scale, onMove, onSelect);
    }, { initialProps: { scale: 0.5 } });
    act(() => result.current.onPointerDown(pointer(element, 100, 100)));
    act(() => result.current.onPointerMove(pointer(element, 120, 110)));
    expect(element.style.translate).toBe('40px 20px');
    expect(onMove).not.toHaveBeenCalled(); expect(renders).toBe(1);
    rerender({ scale: 1 });
    act(() => result.current.onPointerUp(pointer(element, 130, 120)));
    expect(onMove).toHaveBeenCalledExactlyOnceWith({ left: 80, top: 70 }, true);
    expect(onSelect).not.toHaveBeenCalled(); expect(element.style.translate).toBe('');
  });

  it('отменяет жест без сохранения и отличает его от клика', () => {
    const element = document.createElement('button');
    element.setPointerCapture = vi.fn(); element.releasePointerCapture = vi.fn();
    const onMove = vi.fn(); const onSelect = vi.fn();
    const { result } = renderHook(() => useCanvasNodeDrag({ left: 20, top: 30 }, 1, onMove, onSelect));
    act(() => result.current.onPointerDown(pointer(element, 100, 100)));
    act(() => result.current.onPointerMove(pointer(element, 120, 110)));
    act(() => result.current.onPointerCancel(pointer(element, 120, 110)));
    expect(element.style.translate).toBe(''); expect(onMove).not.toHaveBeenCalled();
    act(() => result.current.onPointerUp(pointer(element, 120, 110)));
    expect(onSelect).not.toHaveBeenCalled();
    act(() => result.current.onPointerDown(pointer(element, 100, 100)));
    act(() => result.current.onPointerUp(pointer(element, 102, 102)));
    expect(onSelect).toHaveBeenCalledOnce(); expect(onMove).not.toHaveBeenCalled();
  });
});
