/** @fileoverview Системная отмена камеры синхронно сохраняет последний pan без застрявшего жеста или RAF. */
import { fireEvent } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { cleanupMobileViewport, finger, finishMobileFrames, installMobileFrames, mobileViewport, pendingMobileFrames, touch } from './mobile-viewport-fixture';

beforeEach(installMobileFrames);
afterEach(cleanupMobileViewport);

it.each(['touchcancel', 'blur', 'hidden', 'resize'])('завершает жест при %s без ожидания фонового RAF', reason => {
  const view = mobileViewport();
  touch(view.root, 'touchstart', [finger(1, 120, 90)]);
  touch(view.root, 'touchmove', [finger(1, 150, 130)]);
  expect(view.result.current.viewportLiveRef.current).toBe(true);
  if (reason === 'touchcancel') touch(view.root, 'touchcancel', []);
  else if (reason === 'blur') fireEvent.blur(window);
  else if (reason === 'resize') fireEvent(window, new Event('resize'));
  else {
    vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('hidden');
    fireEvent(document, new Event('visibilitychange'));
  }
  expect(view.result.current.pan).toEqual({ x: 30, y: 40 });
  expect(view.result.current.viewportLiveRef.current).toBe(false);
  expect(pendingMobileFrames()).toBe(0);
  touch(view.root, 'touchmove', [finger(1, 500, 500)]);
  expect(view.result.current.panRef.current).toEqual({ x: 30, y: 40 });
  touch(view.root, 'touchstart', [finger(2, 150, 130)]);
  touch(view.root, 'touchmove', [finger(2, 170, 150)]);
  touch(view.root, 'touchend', []);
  finishMobileFrames();
  expect(view.result.current.pan).toEqual({ x: 50, y: 60 });
  expect(view.measure).toHaveBeenCalledTimes(2);
});

it('размонтирование удаляет touch-обработчики и кадры незавершённого жеста', () => {
  const view = mobileViewport();
  touch(view.root, 'touchstart', [finger(1, 120, 90)]);
  touch(view.root, 'touchmove', [finger(1, 150, 130)]);
  const before = { ...view.result.current.panRef.current };
  view.unmount();
  expect(pendingMobileFrames()).toBe(0);
  touch(view.root, 'touchstart', [finger(2, 300, 300)]);
  touch(view.root, 'touchmove', [finger(2, 400, 400)]);
  expect(view.result.current.panRef.current).toEqual(before);
  expect(view.paintFrame).not.toHaveBeenCalled();
});
