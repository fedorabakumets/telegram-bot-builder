/** @fileoverview Удалённая смена состава большого листа не возвращает пользовательскую камеру к FIT. */
import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import type { Node } from '@/types/bot';
import { useCanvasAutoFit } from '../canvas/use-canvas-auto-fit';

/**
 * Создаёт самостоятельный большой набор без содержимого карточек: хук читает только геометрию.
 * @param prefix - Префикс самостоятельных идентификаторов удалённого состава.
 * @returns Восемьдесят геометрических узлов для реального хука камеры.
 */
function nodes(prefix: string): Node[] {
  return Array.from({ length: 80 }, (_, index) => ({ id: `${prefix}-${index}`, position: { x: index * 400, y: 0 } })) as Node[];
}
/**
 * Создаёт настройки камеры с наблюдаемым настоящим обработчиком FIT.
 * @param suppressAutoFit - Подавлена ли камера на время входящей синхронизации.
 * @returns Параметры одного проекта и листа для проверки жизненного цикла FIT.
 */
function options(suppressAutoFit = false) {
  return { scopeKey: '28/a', fitTrigger: 1, autoFitOnLoad: true, suppressAutoFit,
    nodes: nodes('original'), nodeSizes: new Map<string, {
      /** Измеренная ширина карточки без масштаба. */ width: number;
      /** Измеренная высота карточки без масштаба. */ height: number;
    }>(),
    fitToContentRef: { current: vi.fn() } };
}
beforeEach(() => { vi.useFakeTimers(); localStorage.clear(); });
afterEach(() => { vi.clearAllTimers(); vi.useRealTimers(); });

it('поглощает remote IDs внутри готового листа, сохраняя ручной FIT и первый FIT другого листа', () => {
  const initial = options();
  const { result, rerender } = renderHook(props => useCanvasAutoFit(props), { initialProps: initial });
  expect(initial.fitToContentRef.current).toHaveBeenCalledOnce();
  const remote = { ...initial, nodes: nodes('remote'), suppressAutoFit: true };
  rerender(remote);
  rerender({ ...remote, suppressAutoFit: false });
  act(() => vi.advanceTimersByTime(2000));
  expect(result.current.initialViewportReady).toBe(true);
  expect(initial.fitToContentRef.current).toHaveBeenCalledOnce();
  rerender({ ...remote, suppressAutoFit: false, fitTrigger: 2 });
  expect(initial.fitToContentRef.current).toHaveBeenCalledTimes(2);
  rerender({ ...remote, suppressAutoFit: false, fitTrigger: 2, scopeKey: '28/b' });
  expect(initial.fitToContentRef.current).toHaveBeenCalledTimes(3);
});

it('подавленная первая загрузка и новый лист всё ещё получают первый FIT после снятия запрета', () => {
  const initial = options(true);
  const { rerender } = renderHook(props => useCanvasAutoFit(props), { initialProps: initial });
  expect(initial.fitToContentRef.current).not.toHaveBeenCalled();
  rerender({ ...initial, suppressAutoFit: false });
  expect(initial.fitToContentRef.current).toHaveBeenCalledOnce();
  rerender({ ...initial, scopeKey: '29/b' });
  expect(initial.fitToContentRef.current).toHaveBeenCalledOnce();
  rerender({ ...initial, scopeKey: '29/b', suppressAutoFit: false });
  expect(initial.fitToContentRef.current).toHaveBeenCalledTimes(2);
});

it('после фактического FIT 79 узлов remote-переход к 80 не сбрасывает камеру', () => {
  const initial = options();
  initial.nodes = initial.nodes.slice(0, 79);
  initial.nodeSizes = new Map(initial.nodes.map(node => [node.id, { width: 200, height: 100 }]));
  const { rerender } = renderHook(props => useCanvasAutoFit(props), { initialProps: initial });
  expect(initial.fitToContentRef.current).not.toHaveBeenCalled();
  act(() => vi.advanceTimersByTime(180));
  expect(initial.fitToContentRef.current).toHaveBeenCalledOnce();
  const remote = { ...initial, nodes: nodes('remote'), suppressAutoFit: true };
  rerender(remote);
  rerender({ ...remote, suppressAutoFit: false });
  act(() => vi.advanceTimersByTime(2000));
  expect(initial.fitToContentRef.current).toHaveBeenCalledOnce();
  rerender({ ...remote, suppressAutoFit: false, scopeKey: '28/b' });
  expect(initial.fitToContentRef.current).toHaveBeenCalledTimes(2);
});

it.each([false, true])('возврат A80 через ещё не настроенный Bsmall не наследует готовность A; suppress=%s', suppressed => {
  const initial = options();
  const { rerender } = renderHook(props => useCanvasAutoFit(props), { initialProps: initial });
  expect(initial.fitToContentRef.current).toHaveBeenCalledOnce();
  rerender({ ...initial, scopeKey: '28/b', nodes: initial.nodes.slice(0, 2) });
  rerender({ ...initial, suppressAutoFit: suppressed });
  if (suppressed) {
    expect(initial.fitToContentRef.current).toHaveBeenCalledOnce();
    rerender(initial);
  }
  expect(initial.fitToContentRef.current).toHaveBeenCalledTimes(2);
  act(() => vi.advanceTimersByTime(2000));
  expect(initial.fitToContentRef.current).toHaveBeenCalledTimes(2);
});

it('переход A80 к измеренному Bsmall не отменяет фактический отложенный FIT нового листа', () => {
  const initial = options();
  const { rerender } = renderHook(props => useCanvasAutoFit(props), { initialProps: initial });
  const small = initial.nodes.slice(0, 2);
  rerender({ ...initial, scopeKey: '28/b', nodes: small,
    nodeSizes: new Map(small.map(node => [node.id, { width: 200, height: 100 }])) });
  expect(initial.fitToContentRef.current).toHaveBeenCalledOnce();
  act(() => vi.advanceTimersByTime(180));
  expect(initial.fitToContentRef.current).toHaveBeenCalledTimes(2);
  act(() => vi.advanceTimersByTime(2000));
  expect(initial.fitToContentRef.current).toHaveBeenCalledTimes(2);
});
