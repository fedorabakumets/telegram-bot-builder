/** @fileoverview Регрессии жизненного цикла авто-FIT при измерении, удалённой синхронизации и смене листа. */
import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import type { Node } from '@/types/bot';
import { useCanvasAutoFit } from '../canvas/use-canvas-auto-fit';

beforeEach(() => { vi.useFakeTimers(); localStorage.clear(); });
afterEach(() => { vi.clearAllTimers(); vi.useRealTimers(); });

/**
 * Создаёт небольшой лист с самостоятельными ID для проверки смены области.
 * @param prefix - Префикс ID узлов листа.
 * @returns Два узла с исходными координатами.
 */
function nodes(prefix: string): Node[] {
  return [0, 1].map(index => ({ id: `${prefix}-${index}`, position: { x: index * 400, y: 20 } })) as Node[];
}
/**
 * Монтирует реальный хук с наблюдаемой командой камеры.
 * @param measured - Известны ли размеры хотя бы половины узлов.
 * @returns Хук, свойства текущего листа и счётчик команд FIT.
 */
function fixture(measured = true) {
  const fit = vi.fn(); const initialNodes = nodes('first');
  const options = { autoFitOnLoad: true, suppressAutoFit: false, fitTrigger: 1, nodes: initialNodes,
    nodeSizes: measured ? new Map([[initialNodes[0].id, { width: 200, height: 100 }]]) : new Map<string, { width: number; height: number }>(),
    fitToContentRef: { current: fit },
  };
  const hook = renderHook(props => useCanvasAutoFit(props), { initialProps: options });
  return { ...hook, fit, options };
}

it('после получения размеров делает один FIT и не повторяет его поздним fallback', () => {
  const view = fixture(false);
  act(() => vi.advanceTimersByTime(300));
  expect(view.fit).not.toHaveBeenCalled();
  view.rerender({ ...view.options, nodeSizes: new Map([['first-0', { width: 240, height: 140 }]]) });
  act(() => vi.advanceTimersByTime(1000));
  expect(view.fit).toHaveBeenCalledOnce();
});

it('remote-синхронизация отменяет уже отложенный FIT, сохраняя пользовательский вид', () => {
  const view = fixture();
  view.rerender({ ...view.options, suppressAutoFit: true });
  act(() => vi.advanceTimersByTime(1000));
  expect(view.fit).not.toHaveBeenCalled();
});

it('отключение авто-FIT отменяет ожидание размеров вместо позднего изменения камеры', () => {
  const view = fixture(false);
  view.rerender({ ...view.options, autoFitOnLoad: false });
  act(() => vi.advanceTimersByTime(1200));
  expect(view.fit).not.toHaveBeenCalled();
});

it('при переходе на неизмеренный лист старый debounce не вписывает новый лист до готовности', () => {
  const view = fixture();
  act(() => vi.advanceTimersByTime(100));
  const next = { ...view.options, nodes: nodes('second'), nodeSizes: new Map<string, { width: number; height: number }>(), fitTrigger: 2 };
  view.rerender(next);
  act(() => vi.advanceTimersByTime(250));
  expect(view.fit).not.toHaveBeenCalled();
  view.rerender({ ...next, nodeSizes: new Map([['second-0', { width: 240, height: 140 }]]) });
  act(() => vi.advanceTimersByTime(1000));
  expect(view.fit).toHaveBeenCalledOnce();
});
