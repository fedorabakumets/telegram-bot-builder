/** @fileoverview Гистерезис слоя связей и стабильность видимых карточек при обычном и живом зуме. */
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
  const base = overviewTestNode();
  const target = { ...base, id: 'overview-target', position: { x: 650, y: 220 } };
  const data = { ...base, data: { ...base.data, enableAutoTransition: true, autoTransitionTo: target.id } };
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
  const stable = { nodes: [node, target], pan, panRef: { current: pan }, zoomRef, onNodeSelect: vi.fn(), onNodeDelete: edit,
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
    /** Возвращает изображение первой карточки для проверки сохранения DOM. */
    media: () => view.container.querySelector('[data-canvas-node] img'),
    /** Возвращает декоративную тень, которая отключается в обзорном слое связей. */
    shadow: () => view.container.querySelector('[data-canvas-edge-role="shadow"]'),
    update: (zoom: number, selectedNodeId: string | null = null, initialOverview = false) => {
      zoomRef.current = zoom;
      view.rerender(content(zoom, selectedNodeId, initialOverview));
    } };
}

it('переключает тени связей с гистерезисом 14–16%, сохраняя видимую карточку', () => {
  const view = fixture();
  const image = view.media();
  expect(image).not.toBeNull();
  expect(view.shadow()).toBeNull();
  view.update(15);
  expect(view.shadow()).toBeNull();
  view.update(16);
  expect(view.shadow()).not.toBeNull();
  view.update(14);
  expect(view.shadow()).not.toBeNull();
  view.update(13.9);
  expect(view.shadow()).toBeNull();
  view.update(1, view.data.id);
  expect(view.media()).toBe(image);
  expect(JSON.stringify(view.data)).toBe(view.original);
  expect(view.edit).not.toHaveBeenCalled();
});

it('переключает слой связей до React-коммита камеры и не обходит данные на каждом кадре внутри уровня', () => {
  const view = fixture();
  view.update(100);
  const image = view.media();
  expect(image).not.toBeNull();
  expect(view.shadow()).not.toBeNull();
  act(() => view.overviewStore.publishFrame(1));
  expect(view.shadow()).toBeNull();
  const reads = view.dataReads();
  for (const zoom of [2, 3, 5, 10, 14]) act(() => view.overviewStore.publishFrame(zoom));
  expect(view.dataReads()).toBe(reads);
  view.update(14);
  act(() => view.overviewStore.commitZoom(14));
  expect(view.shadow()).toBeNull();
  act(() => view.overviewStore.publishFrame(100));
  expect(view.shadow()).not.toBeNull();
  expect(view.media()).toBe(image);
  expect(JSON.stringify(view.data)).toBe(view.original);
  expect(view.edit).not.toHaveBeenCalled();
});

it('начальный обзор упрощает связи при масштабе 100% и сохраняет видимое медиа до готовности fit', () => {
  const view = fixture();
  const image = view.media();
  expect(image).not.toBeNull();
  view.update(100, null, true);
  expect(view.shadow()).toBeNull();
  expect(view.media()).toBe(image);
  view.update(100, null, false);
  expect(view.shadow()).not.toBeNull();
  expect(view.media()).toBe(image);
  expect(view.edit).not.toHaveBeenCalled();
});
