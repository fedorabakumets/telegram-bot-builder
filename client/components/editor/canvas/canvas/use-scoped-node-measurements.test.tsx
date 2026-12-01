/** @fileoverview Измерения листа не подменяют fit другого листа и не накапливают удалённые ID. */
import { act, cleanup, renderHook } from '@testing-library/react';
import { afterEach, expect, it } from 'vitest';
import { useScopedNodeMeasurements } from './use-scoped-node-measurements';
import { canvasOverviewGeometry } from './canvas-overview-geometry';

afterEach(cleanup);

it('первый рендер нового листа с тем же ID не получает старую геометрию fit', () => {
  const nodes = [{ id: 'start-message' }];
  const observed: number[] = [];
  const view = renderHook(({ scope }) => {
    const result = useScopedNodeMeasurements(scope, nodes);
    observed.push(canvasOverviewGeometry(nodes, result.nodeSizes).get('start-message')!.height);
    return result;
  }, { initialProps: { scope: '12:forums' } });
  const oldObserver = view.result.current.handleNodeSizeChange;
  act(() => oldObserver('start-message', { width: 900, height: 1900 }));
  expect(observed[observed.length - 1]).toBe(1900);
  observed.length = 0;
  view.rerender({ scope: '28:new' });
  expect(observed.every(height => height === 200)).toBe(true);
  act(() => oldObserver('start-message', { width: 900, height: 2500 }));
  expect(view.result.current.nodeSizes.size).toBe(0);
  act(() => view.result.current.handleNodeSizeChange('start-message', { width: 340, height: 420 }));
  expect(view.result.current.nodeSizes.get('start-message')?.height).toBe(420);
  view.rerender({ scope: '12:forums' });
  act(() => oldObserver('start-message', { width: 900, height: 2500 }));
  expect(view.result.current.nodeSizes.size).toBe(0);
});

it('сохраняет реальные размеры и ссылку при движении и повторном RO, удалённые ID очищает', () => {
  const view = renderHook(({ nodes }) => useScopedNodeMeasurements('12:forums', nodes), {
    initialProps: { nodes: [{ id: 'kept' }, { id: 'deleted' }] },
  });
  act(() => {
    view.result.current.handleNodeSizeChange('kept', { width: 360, height: 480 });
    view.result.current.handleNodeSizeChange('deleted', { width: 320, height: 800 });
  });
  const measured = view.result.current.nodeSizes;
  view.rerender({ nodes: [{ id: 'kept' }, { id: 'deleted' }] });
  expect(view.result.current.nodeSizes).toBe(measured);
  act(() => view.result.current.handleNodeSizeChange('kept', { width: 360, height: 480 }));
  expect(view.result.current.nodeSizes).toBe(measured);
  const observer = view.result.current.handleNodeSizeChange;
  view.rerender({ nodes: [{ id: 'kept' }] });
  expect([...view.result.current.nodeSizes.keys()]).toEqual(['kept']);
  act(() => observer('deleted', { width: 500, height: 1000 }));
  expect(view.result.current.nodeSizes.size).toBe(1);
  view.rerender({ nodes: [] });
  view.rerender({ nodes: [{ id: 'deleted' }] });
  expect(view.result.current.nodeSizes.size).toBe(0);
});
