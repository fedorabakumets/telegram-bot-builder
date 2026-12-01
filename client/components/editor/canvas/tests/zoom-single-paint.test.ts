/** @fileoverview Один кнопочный шаг рисует камеру однократно, сохраняя центр и двухкадровый коммит. */
import { act } from '@testing-library/react';
import { afterEach, beforeEach, expect, it } from 'vitest';
import { cleanupMobileViewport, installMobileFrames, mobileViewport, paintMobileFrame } from './mobile-viewport-fixture';

beforeEach(installMobileFrames);
afterEach(cleanupMobileViewport);

it('zoomIn рисует единственный кадр с центром 800×600 до освобождения слоя и записи React', () => {
  const view = mobileViewport();
  act(() => view.result.current.zoomIn());
  expect(view.paintFrame).toHaveBeenCalledTimes(1);
  expect(view.paintFrame).toHaveBeenCalledWith({ x: -20, y: -15 }, 105, true);
  expect(view.result.current.viewportLiveRef.current).toBe(true);
  expect(view.result.current.zoom).toBe(100);
  paintMobileFrame();
  expect(view.result.current.viewportLiveRef.current).toBe(true);
  paintMobileFrame();
  expect(view.result.current.viewportLiveRef.current).toBe(false);
  expect(view.result.current.zoom).toBe(105);
  expect(view.result.current.pan).toEqual({ x: -20, y: -15 });
  expect(view.paintFrame).toHaveBeenCalledTimes(1);
});

it('сброс использует один финальный кадр, а ограниченный неизменный масштаб не рисует заново', () => {
  const view = mobileViewport();
  act(() => view.result.current.setZoomLevel(200));
  paintMobileFrame(); paintMobileFrame();
  view.paintFrame.mockClear();
  act(() => view.result.current.zoomIn());
  expect(view.paintFrame).not.toHaveBeenCalled();
  act(() => view.result.current.resetZoom());
  expect(view.paintFrame).toHaveBeenCalledTimes(1);
  expect(view.paintFrame).toHaveBeenCalledWith({ x: 0, y: 0 }, 100, true);
  paintMobileFrame(); paintMobileFrame();
  expect(view.result.current.zoom).toBe(100);
  expect(view.result.current.pan).toEqual({ x: 0, y: 0 });
});
