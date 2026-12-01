/** @fileoverview Измерение одной карточки не должно перерисовывать сто неизмеренных обзорных узлов. */
import { act, cleanup, render, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { CanvasContent } from './canvas-content';
import { overviewTestNode, OverviewSizeObserver } from '../tests/node-overview-fixture';
import { createCanvasSpatialStore } from './canvas-spatial-store';
import { useCanvasSpatialDetails } from './use-canvas-spatial-details';

const renders = vi.hoisted(() => new Map<string, number>());
vi.mock('../canvas-node/canvas-node-item', async original => {
  const actual = await original<typeof import('../canvas-node/canvas-node-item')>();
  const { memo, createElement } = await import('react');
  return { ...actual, CanvasNodeItem: memo((props: React.ComponentProps<typeof actual.CanvasNodeItem>) => {
    renders.set(props.node.id, (renders.get(props.node.id) ?? 0) + 1);
    return createElement(actual.CanvasNodeItem, props);
  }) };
});

beforeEach(() => {
  renders.clear();
  OverviewSizeObserver.instances = [];
  vi.stubGlobal('ResizeObserver', OverviewSizeObserver);
});
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

it('сохраняет memo ста неизвестных оболочек после появления нового реального размера', () => {
  const base = overviewTestNode();
  const nodes = Array.from({ length: 101 }, (_, index) => ({
    ...base, id: index === 0 ? 'measured' : `unknown-${index}`, position: { x: 1000000 + index * 400, y: 0 },
  }));
  const pan = { x: 0, y: 0 };
  const stable = {
    nodes, pan, panRef: { current: pan }, zoom: 1, zoomRef: { current: 1 }, selectedNodeId: null,
    onNodeSelect: vi.fn(), onNodeDelete: vi.fn(), onNodeMove: vi.fn(), onSizeChange: vi.fn(), showPortals: false,
  };
  const view = render(<CanvasContent {...stable} nodeSizes={new Map()} />);
  const before = new Map(renders);
  view.rerender(<CanvasContent {...stable} nodeSizes={new Map([['measured', { width: 480, height: 900 }]])} />);
  for (const node of nodes.slice(1)) expect(renders.get(node.id)).toBe(before.get(node.id));
  expect(renders.get('measured')).toBeGreaterThan(before.get('measured')!);
});

it('не теряет тёплую карточку ни на одном рендере при новой ссылке измерений', () => {
  const nodes = [{ id: 'warm', position: { x: 100, y: 100 } }];
  const store = createCanvasSpatialStore({ width: 800, height: 600 });
  const observed: boolean[] = [];
  const pan = { x: 0, y: 0 };
  const view = renderHook(({ sizes }) => {
    const ids = useCanvasSpatialDetails(store, nodes, sizes, pan, 100);
    observed.push(ids.has('warm'));
    return ids;
  }, { initialProps: { sizes: new Map([['warm', { width: 100, height: 100 }]]) } });
  act(() => store.publishFrame({ x: 0, y: -700 }, 100, 800, 600));
  observed.length = 0;
  view.rerender({ sizes: new Map([['warm', { width: 120, height: 140 }]]) });
  expect(observed.length).toBeGreaterThan(0);
  expect(observed.every(Boolean)).toBe(true);
});
