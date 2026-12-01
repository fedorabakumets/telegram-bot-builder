/** @fileoverview Малый масштаб сохраняет подробные видимые карточки и ограниченный прогрев удалённых. */
import { expect, it } from 'vitest';
import { createCanvasSpatialStore } from './canvas-spatial-store';

it('малый масштаб сразу открывает видимые карточки, не монтируя далёкие, а смена режима не сбрасывает DOM', () => {
  const nodes = [{ id: 'near', position: { x: 100, y: 100 } }, { id: 'far', position: { x: 1000000, y: 100 } }];
  const sizes = new Map(nodes.map(node => [node.id, { width: 360, height: 480 }]));
  const store = createCanvasSpatialStore({ width: 800, height: 600 });
  store.setGeometry(nodes, sizes, { scopeKey: '12:forums', overview: true });
  store.publishFrame({ x: 0, y: 0 }, 1, 800, 600);
  expect(store.getSnapshot()).toEqual(new Set(['near']));
  expect(store.getVisibleSnapshot()).toEqual(new Set(['near']));
  store.setGeometry(nodes, sizes, { scopeKey: '12:forums', overview: false });
  store.publishFrame({ x: 0, y: 0 }, 33, 800, 600);
  expect(store.getSnapshot()).toEqual(new Set(['near']));
  const warm = store.getSnapshot();
  for (let cycle = 0; cycle < 3; cycle++) {
    /** Видимость определяется геометрией даже при смене совместимого признака прежнего обзора. */
    store.publishFrame({ x: 0, y: 0 }, 1, 800, 600);
    expect(store.getSnapshot()).toBe(warm);
    store.setGeometry(nodes, sizes, { scopeKey: '12:forums', overview: true });
    store.publishFrame({ x: 0, y: 0 }, 33, 800, 600);
    store.setGeometry(nodes, sizes, { scopeKey: '12:forums', overview: false });
    expect(store.getSnapshot()).toBe(warm);
  }
  store.setGeometry(nodes, sizes, { scopeKey: '28:new', overview: true });
  expect(store.getSnapshot()).toEqual(new Set(['near']));
});

it('малый масштаб не ограничивает обязательные видимые, но дальний прогрев ограничен и удалённые ID очищаются', () => {
  const nodes = Array.from({ length: 160 }, (_, index) => ({ id: `node-${index}`, position: { x: 100, y: 100 } }));
  const sizes = new Map();
  const store = createCanvasSpatialStore({ width: 800, height: 600 });
  store.setGeometry(nodes, sizes, { scopeKey: '12:forums', overview: false });
  expect(store.getSnapshot()?.size).toBe(160);
  store.setGeometry(nodes, sizes, { scopeKey: '12:forums', overview: true });
  expect(store.getSnapshot()?.size).toBe(160);
  store.publishFrame({ x: -10000, y: -10000 }, 100, 800, 600);
  expect(store.getSnapshot()?.size).toBe(128);
  store.setGeometry([], sizes, { scopeKey: '12:forums', overview: true });
  expect(store.getSnapshot()?.size).toBe(0);
});
