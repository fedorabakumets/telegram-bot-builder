/** @fileoverview Тёплые карточки ограничены по количеству и переживают дальний возврат без потери видимых узлов. */
import { expect, it } from 'vitest';
import { canvasRetainedDetailIds } from './canvas-spatial-retention';
import { createCanvasSpatialStore } from './canvas-spatial-store';

/** Неизменная камера для проверки экранных границ независимо от DOM. */
const camera = { pan: { x: 0, y: 0 }, zoom: 100, width: 800, height: 600 };

it('не открывает удалённые карточки впервые и сохраняет короткий выход с возвратом', () => {
  const nodes = [{ id: 'card', position: { x: 100, y: 100 } }, { id: 'untouched', position: { x: 100, y: 1600 } }];
  const sizes = new Map(nodes.map(node => [node.id, { width: 100, height: 100 }]));
  const store = createCanvasSpatialStore(camera);
  store.setGeometry(nodes, sizes);
  expect([...store.getSnapshot()!]).toEqual(['card']);
  store.publishFrame({ x: 0, y: -700 }, 100, 800, 600);
  expect([...store.getSnapshot()!]).toEqual(['card']);
  const warm = store.getSnapshot();
  store.publishFrame({ x: 0, y: 0 }, 100, 800, 600);
  expect(store.getSnapshot()).toBe(warm);
  store.publishFrame({ x: 0, y: -5000 }, 100, 800, 600);
  expect([...store.getSnapshot()!]).toEqual(['card']);
});

it('ограничивает только дополнительные карточки и предпочитает ближайшие', () => {
  const visible = Array.from({ length: 12 }, (_, i) => ({ id: `visible-${i}`, position: { x: 10, y: 10 } }));
  const extras = Array.from({ length: 160 }, (_, i) => ({ id: `warm-${i}`, position: { x: 100, y: 9000 + i * 10 } }));
  const nodes = [...visible, ...extras];
  const sizes = new Map(nodes.map(node => [node.id, { width: 100, height: 100 }]));
  const result = canvasRetainedDetailIds(nodes, sizes, camera, new Set(nodes.map(node => node.id)));
  expect(result.size).toBe(128);
  expect(visible.every(node => result.has(node.id))).toBe(true);
  expect(result.has('warm-0')).toBe(true);
  expect(result.has('warm-115')).toBe(true);
  expect(result.has('warm-116')).toBe(false);
  const mandatory = Array.from({ length: 160 }, (_, i) => ({ id: `all-${i}`, position: { x: 10, y: 10 } }));
  expect(canvasRetainedDetailIds(mandatory, new Map(), camera, new Set()).size).toBe(160);
});

it('сразу удаляет исчезнувшие идентификаторы и не меняет исходную геометрию', () => {
  const node = Object.freeze({ id: 'kept', position: Object.freeze({ x: 100, y: 900 }) });
  const sizes = new Map([['kept', Object.freeze({ width: 100, height: 100 })]]);
  const previous = new Set(['removed', 'kept']);
  const result = canvasRetainedDetailIds([node], sizes, camera, previous);
  expect([...result]).toEqual(['kept']);
  expect([...previous]).toEqual(['removed', 'kept']);
  expect(sizes.get('kept')).toEqual({ width: 100, height: 100 });
});
