/** @fileoverview Независимые стабильные снимки видимости и прогрева публикуются атомарно. */
import { expect, it, vi } from 'vitest';
import { createCanvasSpatialStore } from './canvas-spatial-store';

/** Далёкие карточки позволяют менять видимость, сохраняя обе в прогретом кеше. */
const nodes = [
  { id: 'near', position: { x: 0, y: 0 } },
  { id: 'far', position: { x: 10000, y: 0 } },
];
/** Реальные размеры исключают приблизительный отбор карточек. */
const sizes = new Map(nodes.map(node => [node.id, { width: 100, height: 100 }]));

it('изменение видимости при стабильном прогреве уведомляет только визуальный канал', () => {
  const store = createCanvasSpatialStore({ width: 800, height: 600 });
  store.setGeometry(nodes, sizes);
  store.publishFrame({ x: -10000, y: 0 }, 100, 800, 600);
  const retained = store.getSnapshot();
  const visible = vi.fn(), warm = vi.fn();
  store.subscribeVisible(visible); store.subscribe(warm);
  store.publishFrame({ x: 0, y: 0 }, 100, 800, 600);
  expect(store.getSnapshot()).toBe(retained);
  expect(store.getVisibleSnapshot()).toEqual(new Set(['near']));
  expect(visible).toHaveBeenCalledTimes(1);
  expect(warm).not.toHaveBeenCalled();
  const currentVisible = store.getVisibleSnapshot();
  store.publishFrame({ x: 0, y: 0 }, 100, 800, 600);
  store.commitCamera({ x: 0, y: 0 }, 100, 800, 600);
  expect(store.getVisibleSnapshot()).toBe(currentVisible);
  expect(store.getSnapshot()).toBe(retained);
  expect(visible).toHaveBeenCalledTimes(1);
  expect(warm).not.toHaveBeenCalled();
});

it('оба снимка уже обновлены внутри любого callback публикации', () => {
  const store = createCanvasSpatialStore({ width: 800, height: 600 });
  store.setGeometry(nodes, sizes);
  /** Любой подписчик должен видеть одну согласованную транзакцию камеры. */
  const observe = vi.fn(() => {
    expect(store.getVisibleSnapshot()).toEqual(new Set(['far']));
    expect(store.getSnapshot()).toEqual(new Set(['near', 'far']));
  });
  store.subscribeVisible(observe); store.subscribe(observe);
  store.publishFrame({ x: -10000, y: 0 }, 100, 800, 600);
  expect(observe).toHaveBeenCalledTimes(2);
});

it('новая область не наследует ни видимость, ни прогрев прежнего листа', () => {
  const store = createCanvasSpatialStore({ width: 800, height: 600 });
  store.setGeometry(nodes, sizes, { scopeKey: '28/a', overview: false });
  store.publishFrame({ x: -10000, y: 0 }, 100, 800, 600);
  store.publishFrame({ x: 0, y: 0 }, 100, 800, 600);
  expect(store.getSnapshot()).toEqual(new Set(['near', 'far']));
  const before = store.getVisibleSnapshot();
  store.setGeometry([nodes[1]], sizes, { scopeKey: '28/b', overview: false });
  expect(store.getSnapshot()).toEqual(new Set());
  expect(store.getVisibleSnapshot()).toEqual(new Set());
  expect(store.getVisibleSnapshot()).not.toBe(before);
  expect(store.isScopeCurrent('28/b')).toBe(true);
});
