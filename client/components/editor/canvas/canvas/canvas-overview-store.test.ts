/** @fileoverview Проверки границ детализации камеры и отдельной геометрии ещё не измеренных карточек. */
import { expect, it, vi } from 'vitest';
import { createCanvasOverviewStore, isCanvasOverviewZoom } from './canvas-overview-store';
import { canvasOverviewGeometry } from './canvas-overview-geometry';

it('уведомляет только при смене детализации, а не для каждого кадра камеры', () => {
  const store = createCanvasOverviewStore();
  const listener = vi.fn();
  const unsubscribe = store.subscribe(listener);
  store.publishFrame(1);
  for (let zoom = 2; zoom < 15; zoom++) store.publishFrame(zoom);
  expect(listener).toHaveBeenCalledTimes(1);
  expect(store.getSnapshot()).toBe(true);
  expect(store.isLive()).toBe(true);
  store.publishFrame(15);
  expect(listener).toHaveBeenCalledTimes(2);
  expect(store.getSnapshot()).toBe(false);
  store.commitZoom(100);
  expect(listener).toHaveBeenCalledTimes(2);
  expect(store.isLive()).toBe(false);
  unsubscribe();
  store.commitZoom(1);
  expect(listener).toHaveBeenCalledTimes(2);
});

it('изолирует независимые холсты и не считает нулевой масштаб обзором', () => {
  const first = createCanvasOverviewStore();
  const second = createCanvasOverviewStore();
  first.publishFrame(1);
  expect(first.getSnapshot()).toBe(true);
  expect(second.getSnapshot()).toBe(false);
  expect(isCanvasOverviewZoom(0)).toBe(false);
  expect(isCanvasOverviewZoom(15)).toBe(false);
});

it('сохраняет реальные размеры и не записывает оценку обзора в кэш измерений', () => {
  const measuredSize = { width: 740, height: 1300 };
  const measured = new Map([['known', measuredSize]]);
  const geometry = canvasOverviewGeometry([{ id: 'known' }, { id: 'unknown' }], measured);
  expect(geometry.get('known')).toBe(measuredSize);
  expect(geometry.get('unknown')).toEqual({ width: 320, height: 200 });
  expect(measured.size).toBe(1);
  expect(measured.has('unknown')).toBe(false);
});
