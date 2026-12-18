/** @fileoverview Пространственная детализация CanvasContent при обычном, живом и начальном масштабе. */
import { act, cleanup, render } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { CanvasContent } from '../canvas/canvas-content';
import { createCanvasOverviewStore } from '../canvas/canvas-overview-store';
import { createCanvasSpatialStore } from '../canvas/canvas-spatial-store';
import { overviewTestNode, OverviewSizeObserver } from './node-overview-fixture';

beforeEach(() => { OverviewSizeObserver.instances = []; vi.stubGlobal('ResizeObserver', OverviewSizeObserver); });
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

/**
 * Монтирует настоящие содержимое, обёртку ноды и карточку со стабильными данными и колбэками.
 * @returns Рабочая область и переключение камеры без редакторских команд.
 */
function fixture() {
  const base = overviewTestNode();
  const data = Object.freeze({ ...base, id: 'near' });
  const far = Object.freeze({ ...base, id: 'far', position: Object.freeze({ x: 1000000, y: 220 }) });
  let dataReads = 0;
  const node = new Proxy(data, { get(target, key, receiver) {
    if (key === 'data') dataReads++;
    return Reflect.get(target, key, receiver);
  } });
  const original = JSON.stringify(data);
  const overviewStore = createCanvasOverviewStore();
  const spatialStore = createCanvasSpatialStore({ width: 800, height: 600 });
  const edit = vi.fn();
  const zoomRef = { current: 1 };
  const pan = { x: 0, y: 0 };
  const stable = { nodes: [node, far], pan, panRef: { current: pan }, zoomRef, onNodeSelect: vi.fn(), onNodeDelete: edit,
    onNodeMove: edit, onNodesUpdate: edit, onSizeChange: vi.fn(), nodeSizes: new Map([[node.id, { width: 360, height: 480 }]]),
    showPortals: false, projectId: 28, overviewStore, spatialStore };
  /** Строит разметку при изменении только визуального уровня и выбора.
   * @param zoom - Масштаб React-состояния.
   * @param selectedNodeId - Выбранный узел.
   * @param initialOverview - Обзорный bootstrap до готовности auto-fit.
   * @returns Реальный компонент содержимого холста.
   */
  const content = (zoom: number, selectedNodeId: string | null = null, initialOverview = false) =>
    <CanvasContent {...stable} zoom={zoom} selectedNodeId={selectedNodeId} initialOverview={initialOverview} />;
  const view = render(content(1));
  return { ...view, data, original, edit, overviewStore, spatialStore, dataReads: () => dataReads,
    card: (id = 'near') => view.container.querySelector<HTMLElement>(`[data-canvas-node-wrap="${id}"] [data-canvas-node]`)!,
    update: (zoom: number, selectedNodeId: string | null = null, initialOverview = false) => {
      zoomRef.current = zoom;
      view.rerender(content(zoom, selectedNodeId, initialOverview));
    } };
}

it('сохраняет видимые карточки подробными при любом масштабе и раскрывает выбранную далёкую карточку', () => {
  const view = fixture();
  const image = view.card().querySelector('img');
  for (const zoom of [1, 13.9, 14, 15, 16, 100]) {
    view.update(zoom);
    expect(view.card()).not.toHaveAttribute('data-node-overview', 'true');
    expect(view.card().querySelector('img')).toBe(image);
    expect(view.card('far')).toHaveAttribute('data-node-overview', 'true');
    expect(view.card('far').querySelector('img,video,source,svg')).toBeNull();
  }
  view.update(1, 'far');
  expect(view.card('far')).not.toHaveAttribute('data-node-overview', 'true');
  expect(view.card('far').querySelector('img')).not.toBeNull();
  view.update(1);
  expect(view.card('far')).toHaveAttribute('data-node-overview', 'true');
  expect(view.card('far').querySelector('img')).toBeNull();
  expect(view.card().querySelector('img')).not.toBeNull();
  expect(JSON.stringify(view.data)).toBe(view.original);
  expect(view.edit).not.toHaveBeenCalled();
});

it('живой зум сохраняет пространственную детализацию без повторного чтения данных неподвижных карточек', () => {
  const view = fixture();
  view.update(100);
  const image = view.card().querySelector('img');
  act(() => {
    view.overviewStore.publishFrame(1);
    view.spatialStore.publishFrame({ x: 0, y: 0 }, 1, 800, 600);
  });
  expect(view.card()).not.toHaveAttribute('data-node-overview', 'true');
  const reads = view.dataReads();
  for (const zoom of [2, 3, 5, 10, 14]) act(() => {
    view.overviewStore.publishFrame(zoom);
    view.spatialStore.publishFrame({ x: 0, y: 0 }, zoom, 800, 600);
  });
  expect(view.dataReads()).toBe(reads);
  expect(view.card().querySelector('img')).toBe(image);
  expect(view.card('far')).toHaveAttribute('data-node-overview', 'true');
  view.update(14);
  act(() => {
    view.overviewStore.commitZoom(14);
    view.spatialStore.commitCamera({ x: 0, y: 0 }, 14, 800, 600);
  });
  expect(view.card()).not.toHaveAttribute('data-node-overview', 'true');
  act(() => {
    view.overviewStore.publishFrame(100);
    view.spatialStore.publishFrame({ x: 0, y: 0 }, 100, 800, 600);
  });
  expect(view.card()).not.toHaveAttribute('data-node-overview', 'true');
  expect(view.card().querySelector('img')).not.toBeNull();
  expect(JSON.stringify(view.data)).toBe(view.original);
  expect(view.edit).not.toHaveBeenCalled();
});

it('bootstrap обзора сохраняет медиа видимой карточки и не монтирует медиа далёкой до и после fit', () => {
  const view = fixture();
  const image = view.card().querySelector('img');
  view.update(100, null, true);
  expect(view.card()).not.toHaveAttribute('data-node-overview', 'true');
  expect(view.card().querySelector('img')).toBe(image);
  expect(view.card('far')).toHaveAttribute('data-node-overview', 'true');
  expect(view.card('far').querySelector('img,video,source')).toBeNull();
  view.update(100, null, false);
  expect(view.card()).not.toHaveAttribute('data-node-overview', 'true');
  expect(view.card().querySelector('img')).toBe(image);
  expect(view.card('far')).toHaveAttribute('data-node-overview', 'true');
  expect(view.card('far').querySelector('img,video,source')).toBeNull();
  expect(JSON.stringify(view.data)).toBe(view.original);
  expect(view.edit).not.toHaveBeenCalled();
});
