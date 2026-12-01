/** @fileoverview Пространственная детализация не будит React на каждом кадре и сохраняет измеренную геометрию. */
import { expect, it, vi } from 'vitest';
import { canvasViewportDetailIds } from './canvas-spatial-bounds';
import { createCanvasSpatialStore } from './canvas-spatial-store';

it('публикует только изменения состава подробных карточек и сохраняет ссылки внутри области', () => {
  const nodes = [{ id: 'near', position: { x: 120, y: 40 } }, { id: 'far', position: { x: 10000, y: 40 } }];
  const sizes = new Map(nodes.map(node => [node.id, { width: 360, height: 480 }]));
  const store = createCanvasSpatialStore({ width: 800, height: 600 });
  store.setGeometry(nodes, sizes);
  const snapshot = store.getSnapshot();
  const listener = vi.fn();
  const unsubscribe = store.subscribe(listener);
  for (const x of [1, 2, 4, 8, 0]) store.publishFrame({ x, y: 0 }, 100, 800, 600);
  expect(listener).not.toHaveBeenCalled();
  expect(store.getSnapshot()).toBe(snapshot);
  expect([...snapshot!]).toEqual(['near']);
  store.publishFrame({ x: -9400, y: 0 }, 100, 800, 600);
  expect(listener).toHaveBeenCalledTimes(1);
  expect(store.getSnapshot()).toEqual(new Set(['near', 'far']));
  store.commitCamera({ x: -9400, y: 0 }, 100, 800, 600);
  expect(store.isLive()).toBe(false);
  expect(listener).toHaveBeenCalledTimes(1);
  unsubscribe();
});

it('не пропускает высокую ещё не измеренную карточку, начинающуюся выше экрана', () => {
  const nodes = [{ id: 'unknown', position: { x: 100, y: -900 } }];
  const measured = new Map();
  const result = canvasViewportDetailIds(nodes, measured, { pan: { x: 0, y: 0 }, zoom: 100, width: 800, height: 600 });
  expect(result.has('unknown')).toBe(true);
  expect(measured.size).toBe(0);
});

it('реальные высокие размеры имеют приоритет над приблизительным отбором', () => {
  const nodes = [{ id: 'tall', position: { x: 100, y: -1500 } }];
  const size = { width: 360, height: 1700 };
  const measured = new Map([['tall', size]]);
  const camera = { pan: { x: 0, y: 0 }, zoom: 100, width: 800, height: 600 };
  expect(canvasViewportDetailIds(nodes, new Map(), camera).has('tall')).toBe(false);
  expect(canvasViewportDetailIds(nodes, measured, camera).has('tall')).toBe(true);
  expect(measured.get('tall')).toBe(size);
});

it('пересчитывает область при изменении размера холста без изменения данных узлов', () => {
  const node = Object.freeze({ id: 'resized', position: Object.freeze({ x: 600, y: 40 }) });
  const store = createCanvasSpatialStore({ width: 200, height: 600 });
  store.setGeometry([node], new Map());
  expect(store.getSnapshot()?.has(node.id)).toBe(false);
  store.commitCamera({ x: 0, y: 0 }, 100, 800, 600);
  expect(store.getSnapshot()?.has(node.id)).toBe(true);
  expect(node.position).toEqual({ x: 600, y: 40 });
});
