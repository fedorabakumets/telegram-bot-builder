/** @fileoverview Обзорный уровень настоящего CanvasContent при обычном и живом зуме без изменений проекта. */
import { act, cleanup, render } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { CanvasContent } from '../canvas/canvas-content';
import { createCanvasOverviewStore } from '../canvas/canvas-overview-store';
import { overviewTestNode, OverviewSizeObserver } from './node-overview-fixture';

beforeEach(() => { OverviewSizeObserver.instances = []; vi.stubGlobal('ResizeObserver', OverviewSizeObserver); });
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

/**
 * Монтирует настоящие содержимое, обёртку ноды и карточку со стабильными данными и колбэками.
 * @returns Рабочая область и переключение камеры без редакторских команд.
 */
function fixture() {
  const data = overviewTestNode();
  let dataReads = 0;
  const node = new Proxy(data, { get(target, key, receiver) {
    if (key === 'data') dataReads++;
    return Reflect.get(target, key, receiver);
  } });
  const original = JSON.stringify(data);
  const overviewStore = createCanvasOverviewStore();
  const edit = vi.fn();
  const zoomRef = { current: 1 };
  const pan = { x: 0, y: 0 };
  const stable = { nodes: [node], pan, panRef: { current: pan }, zoomRef, onNodeSelect: vi.fn(), onNodeDelete: edit,
    onNodeMove: edit, onNodesUpdate: edit, onSizeChange: vi.fn(), nodeSizes: new Map([[node.id, { width: 360, height: 480 }]]),
    showPortals: false, projectId: 28, overviewStore };
  /** Строит разметку при изменении только визуального уровня и выбора.
   * @param zoom - Масштаб React-состояния.
   * @param selectedNodeId - Выбранный узел.
   * @param initialOverview - Обзорный bootstrap до готовности auto-fit.
   * @returns Реальный компонент содержимого холста.
   */
  const content = (zoom: number, selectedNodeId: string | null = null, initialOverview = false) =>
    <CanvasContent {...stable} zoom={zoom} selectedNodeId={selectedNodeId} initialOverview={initialOverview} />;
  const view = render(content(1));
  return { ...view, data, original, edit, overviewStore, dataReads: () => dataReads,
    card: () => view.container.querySelector<HTMLElement>('[data-canvas-node]')!,
    update: (zoom: number, selectedNodeId: string | null = null, initialOverview = false) => {
      zoomRef.current = zoom;
      view.rerender(content(zoom, selectedNodeId, initialOverview));
    } };
}

it('переключает детализацию с гистерезисом 14–16% и оставляет выбранную ноду полной', () => {
  const view = fixture();
  expect(view.card()).toHaveAttribute('data-node-overview', 'true');
  expect(view.card().querySelector('img,video,source,svg')).toBeNull();
  view.update(15);
  expect(view.card()).toHaveAttribute('data-node-overview', 'true');
  view.update(16);
  expect(view.card()).not.toHaveAttribute('data-node-overview', 'true');
  expect(view.card().querySelector('img')).not.toBeNull();
  view.update(14);
  expect(view.card()).not.toHaveAttribute('data-node-overview', 'true');
  view.update(13.9);
  expect(view.card()).toHaveAttribute('data-node-overview', 'true');
  view.update(1, view.data.id);
  expect(view.card()).not.toHaveAttribute('data-node-overview', 'true');
  expect(view.card().querySelector('img')).not.toBeNull();
  expect(JSON.stringify(view.data)).toBe(view.original);
  expect(view.edit).not.toHaveBeenCalled();
});

it('переключает LOD до React-коммита камеры и не обходит данные ноды на каждом кадре внутри уровня', () => {
  const view = fixture();
  view.update(100);
  act(() => view.overviewStore.publishFrame(1));
  expect(view.card()).toHaveAttribute('data-node-overview', 'true');
  const reads = view.dataReads();
  for (const zoom of [2, 3, 5, 10, 14]) act(() => view.overviewStore.publishFrame(zoom));
  expect(view.dataReads()).toBe(reads);
  expect(view.card().querySelector('img,video,source')).toBeNull();
  view.update(14);
  act(() => view.overviewStore.commitZoom(14));
  expect(view.card()).toHaveAttribute('data-node-overview', 'true');
  act(() => view.overviewStore.publishFrame(100));
  expect(view.card()).not.toHaveAttribute('data-node-overview', 'true');
  expect(view.card().querySelector('img')).not.toBeNull();
  expect(JSON.stringify(view.data)).toBe(view.original);
  expect(view.edit).not.toHaveBeenCalled();
});

it('bootstrap обзор не монтирует медиа до готовности fit даже при начальных 100%', () => {
  const view = fixture();
  view.update(100, null, true);
  expect(view.card()).toHaveAttribute('data-node-overview', 'true');
  expect(view.card().querySelector('img,video,source')).toBeNull();
  view.update(100, null, false);
  expect(view.card()).not.toHaveAttribute('data-node-overview', 'true');
  expect(view.card().querySelector('img')).not.toBeNull();
  expect(view.edit).not.toHaveBeenCalled();
});
