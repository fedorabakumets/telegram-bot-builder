/** @fileoverview Реальные touch-жесты камеры: последнее положение, центр pinch, переход в pan и лимиты. */
import { afterEach, beforeEach, expect, it } from 'vitest';
import { cleanupMobileViewport, finger, finishMobileFrames, installMobileFrames, mobileViewport, paintMobileFrame, touch } from './mobile-viewport-fixture';

beforeEach(installMobileFrames);
afterEach(cleanupMobileViewport);

it('панорамирует одним пальцем без React-рендера на каждое движение и фиксирует последний кадр', () => {
  const view = mobileViewport();
  touch(view.root, 'touchstart', [finger(1, 120, 90)]);
  const renders = view.renders();
  touch(view.root, 'touchmove', [finger(1, 140, 110)]);
  touch(view.root, 'touchmove', [finger(1, 150, 130)]);
  expect(view.result.current.panRef.current).toEqual({ x: 30, y: 40 });
  expect(view.renders()).toBe(renders);
  expect(view.paintFrame).not.toHaveBeenCalled();
  paintMobileFrame();
  expect(view.paintFrame).toHaveBeenCalledExactlyOnceWith({ x: 30, y: 40 }, 100, false);
  touch(view.root, 'touchend', []);
  finishMobileFrames();
  expect(view.result.current.pan).toEqual({ x: 30, y: 40 });
  expect(view.result.current.viewportLiveRef.current).toBe(false);
});

it('сохраняет мировую точку под центром pinch и измеряет прямоугольник один раз за жест', () => {
  const view = mobileViewport();
  touch(view.root, 'touchstart', [finger(1, 200, 150), finger(2, 300, 150)]);
  touch(view.root, 'touchmove', [finger(1, 150, 150), finger(2, 350, 150)]);
  expect(view.result.current.zoomRef.current).toBe(200);
  expect(view.result.current.panRef.current).toEqual({ x: -150, y: -100 });
  touch(view.root, 'touchmove', [finger(1, 175, 150), finger(2, 325, 150)]);
  const scale = view.result.current.zoomRef.current / 100;
  const pan = view.result.current.panRef.current;
  expect((150 - pan.x) / scale).toBeCloseTo(150);
  expect((100 - pan.y) / scale).toBeCloseTo(100);
  expect(view.measure).toHaveBeenCalledTimes(1);
});

it('фиксирует последнюю точку отпускания из changedTouches, даже если последнего touchmove не было', () => {
  const view = mobileViewport();
  touch(view.root, 'touchstart', [finger(1, 120, 90)]);
  touch(view.root, 'touchmove', [finger(1, 140, 110)]);
  touch(view.root, 'touchend', [], [finger(1, 150, 130)]);
  finishMobileFrames();
  expect(view.result.current.pan).toEqual({ x: 30, y: 40 });
});

it('перемещает камеру двумя пальцами без изменения масштаба при постоянном расстоянии', () => {
  const view = mobileViewport();
  touch(view.root, 'touchstart', [finger(1, 200, 150), finger(2, 300, 150)]);
  touch(view.root, 'touchmove', [finger(1, 230, 190), finger(2, 330, 190)]);
  expect(view.result.current.zoomRef.current).toBe(100);
  expect(view.result.current.panRef.current).toEqual({ x: 30, y: 40 });
});

it('продолжает pan оставшимся пальцем после pinch без скачка положения', () => {
  const view = mobileViewport();
  touch(view.root, 'touchstart', [finger(1, 200, 150), finger(2, 300, 150)]);
  touch(view.root, 'touchmove', [finger(1, 150, 150), finger(2, 350, 150)]);
  touch(view.root, 'touchend', [finger(1, 150, 150)]);
  touch(view.root, 'touchmove', [finger(1, 170, 180)]);
  expect(view.result.current.zoomRef.current).toBe(200);
  expect(view.result.current.panRef.current).toEqual({ x: -130, y: -70 });
  touch(view.root, 'touchend', []);
  finishMobileFrames();
  expect(view.result.current.pan).toEqual({ x: -130, y: -70 });
});

it('принимает второй палец над нодой даже при ещё активном признаке drag', () => {
  const view = mobileViewport({ isNodeBeingDragged: true });
  touch(view.node, 'touchstart', [finger(1, 200, 150)]);
  touch(view.node, 'touchstart', [finger(1, 200, 150), finger(2, 300, 150)]);
  touch(view.node, 'touchmove', [finger(1, 150, 150), finger(2, 350, 150)]);
  expect(view.result.current.zoomRef.current).toBe(200);
  expect(view.result.current.panRef.current).toEqual({ x: -150, y: -100 });
  touch(view.node, 'touchend', [finger(1, 150, 150)]);
  touch(view.node, 'touchmove', [finger(1, 170, 180)]);
  expect(view.result.current.panRef.current).toEqual({ x: -130, y: -70 });
});

it('не перехватывает одиночное касание кнопки управления', () => {
  const view = mobileViewport();
  const start = touch(view.control, 'touchstart', [finger(1, 200, 150)]);
  const move = touch(view.control, 'touchmove', [finger(1, 230, 180)]);
  expect(start.defaultPrevented).toBe(false);
  expect(move.defaultPrevented).toBe(false);
  expect(view.result.current.panRef.current).toEqual({ x: 0, y: 0 });
});

it.each([{ minZoom: 25, maxZoom: 150 }, { minZoom: 1, maxZoom: 200 }])('соблюдает ограничения масштаба $minZoom–$maxZoom', limits => {
  const view = mobileViewport(limits);
  touch(view.root, 'touchstart', [finger(1, 200, 150), finger(2, 300, 150)]);
  touch(view.root, 'touchmove', [finger(1, 0, 150), finger(2, 500, 150)]);
  expect(view.result.current.zoomRef.current).toBe(limits.maxZoom);
  touch(view.root, 'touchmove', [finger(1, 249.5, 150), finger(2, 250.5, 150)]);
  expect(view.result.current.zoomRef.current).toBe(limits.minZoom);
});
