/** @fileoverview Поздний React-коммит прежнего жеста не затирает синхронные refs уже начавшегося движения камеры. */
import { act, fireEvent } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { cleanupMobileViewport, finishMobileFrames, installMobileFrames, mobileViewport } from './mobile-viewport-fixture';

beforeEach(installMobileFrames);
afterEach(cleanupMobileViewport);

it('сохраняет обратный wheel на 20px между окончанием предыдущего RAF и его React-эффектами', () => {
  const view = mobileViewport();
  fireEvent.wheel(view.root, { deltaX: 20, deltaY: 0 });
  act(() => vi.advanceTimersByTime(100));
  /** Внешний act удерживает React-эффекты, пока новый ввод уже обновляет refs следующего жеста. */
  act(() => {
    finishMobileFrames();
    fireEvent.wheel(view.root, { deltaX: -20, deltaY: 0 });
  });
  expect(view.result.current.panRef.current).toEqual({ x: 0, y: 0 });
  finishMobileFrames();
  act(() => vi.advanceTimersByTime(100));
  finishMobileFrames();
  expect(view.result.current.pan).toEqual({ x: 0, y: 0 });
  expect(view.result.current.panRef.current).toEqual({ x: 0, y: 0 });
});

it('сохраняет новый масштаб и смещение, когда старый zoom-коммит ещё не применил свои эффекты', () => {
  const view = mobileViewport();
  act(() => view.result.current.setZoomLevel(150));
  act(() => {
    finishMobileFrames();
    view.result.current.resetZoom();
  });
  expect(view.result.current.zoomRef.current).toBe(100);
  expect(view.result.current.panRef.current).toEqual({ x: 0, y: 0 });
  finishMobileFrames();
  expect(view.result.current.zoom).toBe(100);
  expect(view.result.current.pan).toEqual({ x: 0, y: 0 });
});
