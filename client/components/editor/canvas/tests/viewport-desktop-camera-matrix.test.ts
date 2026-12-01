/** @fileoverview Настоящая камера сохраняет длинные вертикальные маршруты и якорь Ctrl-колеса на всех рабочих масштабах. */
import { act, fireEvent } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { cleanupMobileViewport, finishMobileFrames, installMobileFrames, mobileViewport, paintMobileFrame, pendingMobileFrames } from './mobile-viewport-fixture';

/** Масштабы обзора, обе стороны LOD и полноценная детализация. */
const levels = [1, 6, 14, 16, 33, 100, 200];
beforeEach(installMobileFrames);
afterEach(cleanupMobileViewport);

it.each(levels)('сохраняет вертикальные дельты вниз/вверх за три прохода при %s%%', zoom => {
  const view = mobileViewport();
  const origin = { x: 312.125, y: -208.875 };
  act(() => { view.result.current.setPan(origin); view.result.current.setZoom(zoom); });
  const renders = view.renders();
  for (let cycle = 0; cycle < 3; cycle++) {
    for (const direction of [1, -1]) {
      for (let index = 0; index < 32; index++) {
        fireEvent.wheel(view.root, { deltaX: 0, deltaY: direction * 11.5 });
        expect(pendingMobileFrames()).toBeLessThanOrEqual(1);
        if (index % 5 === 0) paintMobileFrame();
      }
    }
    expect(view.result.current.panRef.current).toEqual(origin);
    expect(view.result.current.zoomRef.current).toBe(zoom);
  }
  expect(view.renders()).toBe(renders);
  paintMobileFrame();
  act(() => vi.advanceTimersByTime(100));
  finishMobileFrames();
  expect(view.result.current.pan).toEqual(origin);
  expect(view.result.current.zoom).toBe(zoom);
});

it.each(levels)('Ctrl-колесо сохраняет мировую точку под курсором при исходных %s%%', zoom => {
  const view = mobileViewport();
  const origin = { x: 132, y: -256 };
  act(() => { view.result.current.setPan(origin); view.result.current.setZoom(zoom); });
  const local = { x: 275, y: 185 };
  const world = { x: (local.x - origin.x) / (zoom / 100), y: (local.y - origin.y) / (zoom / 100) };
  for (const deltaY of [-7, 9, -200, 200]) {
    fireEvent.wheel(view.root, { ctrlKey: true, deltaY, clientX: local.x + 100, clientY: local.y + 50 });
    const scale = view.result.current.zoomRef.current / 100;
    expect((local.x - view.result.current.panRef.current.x) / scale).toBeCloseTo(world.x, 8);
    expect((local.y - view.result.current.panRef.current.y) / scale).toBeCloseTo(world.y, 8);
    expect(view.result.current.zoomRef.current).toBeGreaterThanOrEqual(1);
    expect(view.result.current.zoomRef.current).toBeLessThanOrEqual(200);
  }
  paintMobileFrame();
  act(() => vi.advanceTimersByTime(100));
  finishMobileFrames();
  expect(view.result.current.zoom).toBe(view.result.current.zoomRef.current);
});
