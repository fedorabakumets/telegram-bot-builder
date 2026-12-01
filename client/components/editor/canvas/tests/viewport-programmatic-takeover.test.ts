/** @fileoverview Программный фокус забирает камеру у прежнего жеста без позднего сброса координат или hover-защиты. */
import { act, fireEvent } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { cleanupMobileViewport, finger, finishMobileFrames, installMobileFrames, mobileViewport, pendingMobileFrames, touch } from './mobile-viewport-fixture';

beforeEach(installMobileFrames);
afterEach(cleanupMobileViewport);

it('старый wheel-коммит не отменяет программный фокус или его защиту в течение CSS-перехода', () => {
  const view = mobileViewport();
  fireEvent.wheel(view.root, { deltaX: 20, deltaY: 0 });
  expect(pendingMobileFrames()).toBe(1);
  act(() => {
    view.result.current.setPan({ x: 200, y: 300 });
    view.result.current.setZoom(70);
    view.result.current.triggerTransformAnimation();
  });
  expect(view.result.current.viewportLiveRef.current).toBe(false);
  expect(pendingMobileFrames()).toBe(0);
  expect(view.root).toHaveAttribute('data-viewport-gesture');
  act(() => vi.advanceTimersByTime(120));
  finishMobileFrames();
  expect(view.result.current.pan).toEqual({ x: 200, y: 300 });
  expect(view.result.current.zoom).toBe(70);
  expect(view.root).toHaveAttribute('data-viewport-gesture');
  act(() => vi.advanceTimersByTime(101));
  expect(view.root).not.toHaveAttribute('data-viewport-gesture');
  expect(view.paintFrame).not.toHaveBeenCalled();
});

it('после программного фокуса игнорирует поздний touchmove старого жеста и принимает новый', () => {
  const view = mobileViewport();
  touch(view.root, 'touchstart', [finger(1, 120, 90)]);
  touch(view.root, 'touchmove', [finger(1, 150, 130)]);
  act(() => {
    view.result.current.setPan({ x: 123, y: 456 });
    view.result.current.triggerTransformAnimation();
  });
  touch(view.root, 'touchmove', [finger(1, 500, 500)]);
  expect(view.result.current.panRef.current).toEqual({ x: 123, y: 456 });
  expect(pendingMobileFrames()).toBe(0);
  touch(view.root, 'touchstart', [finger(2, 100, 100)]);
  touch(view.root, 'touchmove', [finger(2, 110, 110)]);
  expect(view.result.current.panRef.current).toEqual({ x: 133, y: 466 });
});

it.each(['setZoomLevel', 'resetZoom'] as const)('команда %s отменяет опору прежнего touch-pan до следующего касания', action => {
  const view = mobileViewport();
  act(() => { view.result.current.setZoom(33); view.result.current.setPan({ x: 132, y: -256 }); });
  touch(view.root, 'touchstart', [finger(1, 120, 90)]);
  touch(view.root, 'touchmove', [finger(1, 150, 130)]);
  act(() => {
    if (action === 'setZoomLevel') view.result.current.setZoomLevel(150);
    else view.result.current.resetZoom();
  });
  const target = { ...view.result.current.panRef.current };
  const targetZoom = view.result.current.zoomRef.current;
  touch(view.root, 'touchmove', [finger(1, 500, 500)]);
  expect(view.result.current.zoomRef.current).toBe(targetZoom);
  expect(view.result.current.panRef.current).toEqual(target);
  finishMobileFrames();
  expect(view.result.current.zoom).toBe(targetZoom);
  expect(view.result.current.pan).toEqual(target);
});
