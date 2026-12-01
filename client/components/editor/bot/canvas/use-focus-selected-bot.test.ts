/** @fileoverview Фокус камеры без синхронных измерений и повторного центрирования при перетаскивании. */
import { act, cleanup, renderHook } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { useFocusSelectedBot } from './use-focus-selected-bot';

afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

it('использует размеры наблюдателя и не двигает камеру при изменении раскладки', () => {
  let notify: ResizeObserverCallback = () => {};
  const disconnect = vi.fn();
  vi.stubGlobal('ResizeObserver', class {
    /** Сохраняет уведомление браузера для проверки изменения размеров. */
    constructor(callback: ResizeObserverCallback) { notify = callback; }
    /** Регистрирует интерес к элементу без синхронного измерения. */
    observe() {}
    /** Прекращает наблюдение после размонтирования. */
    disconnect = disconnect;
  });
  vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) => { callback(0); return 1; });
  vi.stubGlobal('cancelAnimationFrame', vi.fn());
  const element = document.createElement('div');
  const measure = vi.fn(() => { throw new Error('Синхронное измерение'); });
  Object.defineProperty(element, 'clientWidth', { get: measure });
  Object.defineProperty(element, 'clientHeight', { get: measure });
  const setPan = vi.fn(); const animate = vi.fn();
  const options = { canvasRef: { current: element }, zoomRef: { current: 100 },
    panRef: { current: { x: 0, y: 0 } }, setPan, triggerTransformAnimation: animate, overlayPanelWidth: 200 };
  const { rerender, unmount } = renderHook(({ positions, selectedTokenId }) => useFocusSelectedBot({
    ...options, positions, selectedTokenId,
  }), { initialProps: { positions: { 1: { left: 20, top: 30 }, 2: { left: 300, top: 40 } }, selectedTokenId: 1 } });
  act(() => notify([{ target: element, contentRect: { width: 1000, height: 800 } } as unknown as ResizeObserverEntry], {} as ResizeObserver));
  expect(setPan).toHaveBeenCalledExactlyOnceWith({ x: 516, y: 322 });
  rerender({ positions: { 1: { left: 150, top: 50 }, 2: { left: 400, top: 40 } }, selectedTokenId: 1 });
  expect(setPan).toHaveBeenCalledOnce();
  rerender({ positions: { 1: { left: 150, top: 50 }, 2: { left: 400, top: 40 } }, selectedTokenId: 2 });
  expect(setPan).toHaveBeenLastCalledWith({ x: 136, y: 312 });
  expect(measure).not.toHaveBeenCalled();
  unmount(); expect(disconnect).toHaveBeenCalledOnce();
});
