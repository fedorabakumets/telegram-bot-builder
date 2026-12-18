/** @fileoverview Обзорный режим сокращает слой связей без изменения их геометрии, размеров или данных проекта. */
import { cleanup, render } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import type { Node } from '@/types/bot';
import { CanvasContent } from '../canvas/canvas-content';
import { overviewTestNode, OverviewSizeObserver } from './node-overview-fixture';

beforeEach(() => { OverviewSizeObserver.instances = []; vi.stubGlobal('ResizeObserver', OverviewSizeObserver); });
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

it('сохраняет путь связи и измеренные размеры при уменьшении детализации и возврате полного масштаба', () => {
  const base = overviewTestNode();
  const source = { ...base, data: { ...base.data, enableAutoTransition: true, autoTransitionTo: 'overview-target' } } as Node;
  const target = { id: 'overview-target', type: 'delay', position: { x: 650, y: 220 }, data: { buttons: [], delay: 5 } } as unknown as Node;
  for (const node of [source, target]) { Object.freeze(node.data); Object.freeze(node.position); Object.freeze(node); }
  const nodes = Object.freeze([source, target]) as unknown as Node[];
  const original = JSON.stringify(nodes);
  const nodeSizes = new Map([[source.id, { width: 360, height: 480 }], [target.id, { width: 208, height: 100 }]]);
  const originalSizes = JSON.stringify([...nodeSizes]);
  const edit = vi.fn();
  const pan = { x: 0, y: 0 };
  const stable = { nodes, pan, panRef: { current: pan }, zoomRef: { current: 100 }, selectedNodeId: null,
    onNodeSelect: vi.fn(), onNodeDelete: edit, onNodeMove: edit, onNodesUpdate: edit, onSizeChange: vi.fn(),
    nodeSizes, showPortals: false, projectId: 28 };
  /** Переключает только экранный масштаб без редакторских команд.
   * @param zoom - Процент масштаба.
   * @returns Реальный холст с узлами и соединением.
   */
  const content = (zoom: number) => <CanvasContent {...stable} zoom={zoom} />;
  const view = render(content(100));
  const line = () => view.container.querySelector('path[marker-end]')!;
  const path = line().getAttribute('d');
  /** Подробности видимой карточки не заменяются при упрощении слоя связей. */
  const image = view.container.querySelector('[data-canvas-node] img');
  expect(image).not.toBeNull();
  const fullPaths = view.container.querySelectorAll('[data-canvas-connections] path').length;
  expect(path).toBeTruthy();
  view.rerender(content(1));
  expect(line().getAttribute('d')).toBe(path);
  expect(view.container.querySelectorAll('[data-canvas-connections] path').length).toBeLessThan(fullPaths);
  expect(view.container.querySelector('[data-canvas-node] img')).toBe(image);
  expect(JSON.stringify([...nodeSizes])).toBe(originalSizes);
  view.rerender(content(100));
  expect(line().getAttribute('d')).toBe(path);
  expect(view.container.querySelectorAll('[data-canvas-connections] path').length).toBe(fullPaths);
  expect(JSON.stringify(nodes)).toBe(original);
  expect(edit).not.toHaveBeenCalled();
});
