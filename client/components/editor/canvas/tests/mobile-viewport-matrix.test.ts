/** @fileoverview Геометрия настоящей камеры на шести мобильных размерах и устойчивость смены состава пальцев. */
import { afterEach, beforeEach, expect, it } from 'vitest';
import { cleanupMobileViewport, finger, finishMobileFrames, installMobileFrames, mobileViewport, touch } from './mobile-viewport-fixture';

beforeEach(installMobileFrames);
afterEach(cleanupMobileViewport);

it.each([
  { width: 360, height: 800 }, { width: 390, height: 844 }, { width: 412, height: 915 },
  { width: 800, height: 360 }, { width: 844, height: 390 }, { width: 915, height: 412 },
])('pan и pinch сохраняют опорную точку в рабочей области $width×$height', viewport => {
  const view = mobileViewport({ viewport });
  touch(view.root, 'touchstart', [finger(1, 120, 90)]);
  touch(view.root, 'touchmove', [finger(1, 140, 120)]);
  touch(view.root, 'touchend', [], [finger(1, 140, 120)]);
  finishMobileFrames();
  expect(view.result.current.pan).toEqual({ x: 20, y: 30 });
  const x = 100 + viewport.width / 2; const y = 50 + viewport.height / 2;
  touch(view.root, 'touchstart', [finger(2, x - 40, y), finger(3, x + 40, y)]);
  touch(view.root, 'touchmove', [finger(2, x - 80, y), finger(3, x + 80, y)]);
  expect(view.result.current.zoomRef.current).toBe(200);
  const pan = view.result.current.panRef.current;
  expect((viewport.width / 2 - pan.x) / 2).toBeCloseTo(viewport.width / 2 - 20);
  expect((viewport.height / 2 - pan.y) / 2).toBeCloseTo(viewport.height / 2 - 30);
  touch(view.root, 'touchend', [], [finger(2, x - 80, y), finger(3, x + 80, y)]);
  finishMobileFrames();
  expect(view.result.current.zoom).toBe(200);
  expect(view.result.current.viewportLiveRef.current).toBe(false);
});

it('третий палец не меняет опору двух выбранных пальцев, а порядок TouchList не меняет геометрию', () => {
  const view = mobileViewport();
  const first = finger(1, 200, 150); const second = finger(2, 300, 150); const third = finger(3, 500, 500);
  touch(view.root, 'touchstart', [first, second]);
  touch(view.root, 'touchstart', [first, second, third], [third]);
  touch(view.root, 'touchmove', [first, second, finger(3, 600, 600)]);
  expect(view.result.current.zoomRef.current).toBe(100);
  expect(view.result.current.panRef.current).toEqual({ x: 0, y: 0 });
  touch(view.root, 'touchend', [first, second], [finger(3, 600, 600)]);
  touch(view.root, 'touchmove', [finger(2, 350, 150), finger(1, 150, 150)]);
  expect(view.result.current.zoomRef.current).toBe(200);
  expect(view.result.current.panRef.current).toEqual({ x: -150, y: -100 });
});
