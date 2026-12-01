/** @fileoverview Обзор сохраняет ограниченный прогрев без открытия новых медиа и без наследования другого листа. */
import { expect, it } from 'vitest';
import { createCanvasSpatialStore } from './canvas-spatial-store';

it('холодный обзор не гидратирует карточки, а возвратный обзор сохраняет только уже открытые ID', () => {
  const nodes = [{ id: 'near', position: { x: 100, y: 100 } }, { id: 'far', position: { x: 10000, y: 100 } }];
  const sizes = new Map(nodes.map(node => [node.id, { width: 360, height: 480 }]));
  const store = createCanvasSpatialStore({ width: 800, height: 600 });
  store.setGeometry(nodes, sizes, { scopeKey: '12:forums', overview: true });
  store.publishFrame({ x: 0, y: 0 }, 1, 800, 600);
  expect(store.getSnapshot()?.size).toBe(0);
  store.setGeometry(nodes, sizes, { scopeKey: '12:forums', overview: false });
  store.publishFrame({ x: 0, y: 0 }, 33, 800, 600);
  expect(store.getSnapshot()).toEqual(new Set(['near']));
  const warm = store.getSnapshot();
  for (let cycle = 0; cycle < 3; cycle++) {
    /** Камера публикуется раньше визуального LOD; чужие обзорные ID не должны попасть в прогрев. */
    store.publishFrame({ x: 0, y: 0 }, 1, 800, 600);
    expect(store.getSnapshot()).toBe(warm);
    store.setGeometry(nodes, sizes, { scopeKey: '12:forums', overview: true });
    store.publishFrame({ x: 0, y: 0 }, 33, 800, 600);
    store.setGeometry(nodes, sizes, { scopeKey: '12:forums', overview: false });
    expect(store.getSnapshot()).toBe(warm);
  }
  store.setGeometry(nodes, sizes, { scopeKey: '28:new', overview: true });
  expect(store.getSnapshot()?.size).toBe(0);
});

it('обзор ограничивает прежний сверхлимитный обязательный набор и удаляет исчезнувшие ID', () => {
  const nodes = Array.from({ length: 160 }, (_, index) => ({ id: `node-${index}`, position: { x: 100, y: 100 } }));
  const sizes = new Map();
  const store = createCanvasSpatialStore({ width: 800, height: 600 });
  store.setGeometry(nodes, sizes, { scopeKey: '12:forums', overview: false });
  expect(store.getSnapshot()?.size).toBe(160);
  store.setGeometry(nodes, sizes, { scopeKey: '12:forums', overview: true });
  expect(store.getSnapshot()?.size).toBe(128);
  store.setGeometry([], sizes, { scopeKey: '12:forums', overview: true });
  expect(store.getSnapshot()?.size).toBe(0);
});
