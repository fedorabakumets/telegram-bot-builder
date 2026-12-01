/** @fileoverview Камера принимает только касания холста и не перехватывает параллельный ввод в панелях и кнопках. */
import { afterEach, beforeEach, expect, it } from 'vitest';
import { cleanupMobileViewport, finger, finishMobileFrames, installMobileFrames, mobileViewport, touch } from './mobile-viewport-fixture';

/** Касание сохраняет исходную цель независимо от перемещения пальца по экрану.
 * @param target - Элемент, на котором началось касание.
 * @param identifier - Постоянный идентификатор пальца.
 * @param x - Экранная координата по X.
 * @param y - Экранная координата по Y.
 * @returns Контакт с полями настоящего Touch, включая его владельца.
 */
const on = (target: EventTarget, identifier: number, x: number, y: number) => ({ ...finger(identifier, x, y), target });
beforeEach(installMobileFrames);
afterEach(cleanupMobileViewport);

it('палец на внешней панели не превращает одиночный pan холста в pinch и не мешает завершению камеры', () => {
  const view = mobileViewport();
  const field = document.createElement('input'); document.body.append(field);
  const outside = on(field, 9, 900, 400);
  try {
    touch(view.root, 'touchstart', [outside, on(view.root, 1, 120, 90)], [on(view.root, 1, 120, 90)]);
    touch(view.root, 'touchmove', [outside, on(view.root, 1, 150, 130)], [on(view.root, 1, 150, 130)]);
    expect(view.result.current.zoomRef.current).toBe(100);
    expect(view.result.current.panRef.current).toEqual({ x: 30, y: 40 });
    touch(view.root, 'touchend', [outside], [on(view.root, 1, 150, 130)]);
    finishMobileFrames();
    expect(view.result.current.pan).toEqual({ x: 30, y: 40 });
    expect(view.result.current.viewportLiveRef.current).toBe(false);
  } finally { field.remove(); }
});

it('второй палец на кнопке не меняет масштаб и сохраняет нативные start/end во время pan', () => {
  const view = mobileViewport();
  const camera = on(view.root, 1, 120, 90);
  const button = on(view.control, 2, 400, 400);
  touch(view.root, 'touchstart', [camera], [camera]);
  const start = touch(view.control, 'touchstart', [camera, button], [button]);
  touch(view.root, 'touchmove', [on(view.root, 1, 150, 130), button], [on(view.root, 1, 150, 130)]);
  expect(start.defaultPrevented).toBe(false);
  expect(view.result.current.zoomRef.current).toBe(100);
  expect(view.result.current.panRef.current).toEqual({ x: 30, y: 40 });
  const end = touch(view.control, 'touchend', [on(view.root, 1, 150, 130)], [button]);
  expect(end.defaultPrevented).toBe(false);
  touch(view.root, 'touchmove', [on(view.root, 1, 160, 140)]);
  expect(view.result.current.panRef.current).toEqual({ x: 40, y: 50 });
});

it('touchcancel кнопки не завершает принадлежащий другому пальцу жест камеры', () => {
  const view = mobileViewport();
  touch(view.root, 'touchstart', [on(view.root, 1, 120, 90)]);
  touch(view.root, 'touchmove', [on(view.root, 1, 150, 130)]);
  const cancel = touch(view.control, 'touchcancel', [on(view.root, 1, 150, 130)], [on(view.control, 2, 400, 400)]);
  expect(cancel.defaultPrevented).toBe(false);
  expect(view.result.current.viewportLiveRef.current).toBe(true);
  touch(view.root, 'touchmove', [on(view.root, 1, 160, 140)]);
  expect(view.result.current.panRef.current).toEqual({ x: 40, y: 50 });
});

it('родная цель касания получает отпускание за пределами элемента и сохраняет последнюю точку', () => {
  const view = mobileViewport();
  touch(view.root, 'touchstart', [on(view.root, 1, 120, 90)]);
  touch(view.root, 'touchmove', [on(view.root, 1, 950, 700)]);
  touch(view.root, 'touchend', [], [on(view.root, 1, 1000, 750)]);
  finishMobileFrames();
  expect(view.result.current.pan).toEqual({ x: 880, y: 660 });
  expect(view.result.current.viewportLiveRef.current).toBe(false);
});
