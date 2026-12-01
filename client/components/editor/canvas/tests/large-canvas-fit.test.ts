/** @fileoverview Старт большого листа: FIT до тяжёлого кадра без позднего сброса пользовательского масштаба. */
import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import type { Node } from '@/types/bot';
import { useCanvasAutoFit } from '../canvas/use-canvas-auto-fit';

beforeEach(() => { vi.useFakeTimers(); localStorage.clear(); });
afterEach(() => { vi.clearAllTimers(); vi.useRealTimers(); });
/**
 * Создаёт лист, которому необходим ранний обзор вместо монтирования тяжёлого содержимого.
 * @param prefix - Самостоятельная область идентификаторов листа.
 * @returns Восемьдесят узлов с реальными координатами, но ещё без DOM-измерений.
 */
function largeNodes(prefix: string): Node[] {
  return Array.from({ length: 80 }, (_, index) => ({ id: `${prefix}-${index}`, position: { x: index * 400, y: 20 } })) as Node[];
}

it('не ждёт ResizeObserver и не сбрасывает выбранный пользователем вид при поздних измерениях', () => {
  const nodes = largeNodes('large'); const fit = vi.fn();
  const options = { nodes, nodeSizes: new Map<string, { width: number; height: number }>(), autoFitOnLoad: true,
    suppressAutoFit: false, fitTrigger: 1, fitToContentRef: { current: fit },
  };
  const { result, rerender } = renderHook(props => useCanvasAutoFit(props), { initialProps: options });
  expect(fit).toHaveBeenCalledExactlyOnceWith({ animate: false });
  expect(result.current.initialViewportReady).toBe(true);
  act(() => vi.advanceTimersByTime(1200));
  expect(fit).toHaveBeenCalledOnce();
  const measured = new Map(nodes.slice(0, 40).map(node => [node.id, { width: 240, height: 160 }]));
  rerender({ ...options, nodeSizes: measured });
  act(() => vi.advanceTimersByTime(1000));
  expect(fit).toHaveBeenCalledOnce();
  rerender({ ...options, nodeSizes: new Map(nodes.map(node => [node.id, { width: 240, height: 160 }])) });
  act(() => vi.advanceTimersByTime(1000));
  expect(fit).toHaveBeenCalledOnce();
});

it('загрузка empty→large и смена большого листа не используют готовность предыдущей области', () => {
  const fit = vi.fn(); const states: Array<{ /** Первый ID текущего листа. */ id: string; /** Готова ли камера области. */ ready: boolean }> = [];
  const options = { nodes: [] as Node[], nodeSizes: new Map<string, { width: number; height: number }>(),
    autoFitOnLoad: true, suppressAutoFit: false, fitTrigger: 1, fitToContentRef: { current: fit },
  };
  const { rerender } = renderHook(props => {
    const state = useCanvasAutoFit(props); states.push({ id: props.nodes[0]?.id ?? '', ready: state.initialViewportReady }); return state;
  }, { initialProps: options });
  expect(fit).not.toHaveBeenCalled();
  rerender({ ...options, nodes: largeNodes('first') });
  expect(states.filter(state => state.id === 'first-0').map(state => state.ready)).toEqual([false, true]);
  rerender({ ...options, nodes: largeNodes('second'), fitTrigger: 2 });
  expect(states.filter(state => state.id === 'second-0').map(state => state.ready)).toEqual([false, true]);
  expect(fit).toHaveBeenCalledTimes(2);
});

it.each(['fitTrigger', 'scopeKey'] as const)('повторяющиеся ID большого листа изолированы по %s', dimension => {
  const fit = vi.fn();
  const states: boolean[] = [];
  const source = largeNodes('same-ids');
  const options = { nodes: source, nodeSizes: new Map<string, { width: number; height: number }>(),
    autoFitOnLoad: true, suppressAutoFit: false, fitTrigger: 1, scopeKey: 'project-12/sheet-a', fitToContentRef: { current: fit },
  };
  const { rerender } = renderHook(props => {
    const state = useCanvasAutoFit(props);
    states.push(state.initialViewportReady);
    return state;
  }, { initialProps: options });
  expect(fit).toHaveBeenCalledExactlyOnceWith({ animate: false });
  states.length = 0;
  const next = dimension === 'fitTrigger' ? { ...options, fitTrigger: 2 }
    : { ...options, scopeKey: 'project-13/sheet-b' };
  rerender(next);
  expect(states).toEqual([false, true]);
  expect(fit).toHaveBeenCalledTimes(2);
  expect(fit).toHaveBeenLastCalledWith({ animate: false });
  rerender({ ...next, nodeSizes: new Map(source.map(node => [node.id, { width: 240, height: 160 }])) });
  act(() => vi.advanceTimersByTime(1200));
  expect(fit).toHaveBeenCalledTimes(2);
});
