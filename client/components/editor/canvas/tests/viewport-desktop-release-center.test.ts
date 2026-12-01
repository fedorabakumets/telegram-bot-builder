/** @fileoverview Последняя точка отпускания камеры и центр кнопочного зума проверяются на настоящем viewport-хуке. */
import { act, fireEvent } from '@testing-library/react';
import type { MouseEvent as ReactMouseEvent } from 'react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { cleanupMobileViewport, finishMobileFrames, installMobileFrames, mobileViewport } from './mobile-viewport-fixture';

beforeEach(installMobileFrames);
afterEach(cleanupMobileViewport);

it('mouseup вне элемента фиксирует собственные координаты, даже если последний mousemove был раньше', () => {
  const view = mobileViewport();
  act(() => view.result.current.handleMouseDown({
    target: view.root, button: 0, altKey: false, clientX: 120, clientY: 100, preventDefault: vi.fn(),
  } as unknown as ReactMouseEvent));
  fireEvent.mouseMove(document, { clientX: 150, clientY: 140 });
  fireEvent.mouseUp(document, { clientX: 180, clientY: 190 });
  finishMobileFrames();
  expect(view.result.current.pan).toEqual({ x: 60, y: 90 });
  expect(view.result.current.panRef.current).toEqual({ x: 60, y: 90 });
});

/** Обзорные и подробные масштабы проверяются обеими кнопками, включая ограничения диапазона. */
const buttonCases = [1, 6, 14, 16, 33, 100, 200].flatMap(zoom => (['zoomIn', 'zoomOut'] as const).map(action => ({ zoom, action })));
it.each(buttonCases)('кнопка $action при $zoom% сохраняет центр фактического холста, а не внешнего контейнера', ({ action, zoom }) => {
  const view = mobileViewport();
  vi.spyOn(document.body, 'getBoundingClientRect').mockReturnValue({ left: 0, top: 0, width: 1000, height: 800 } as DOMRect);
  const origin = { x: 132, y: -256 };
  act(() => { view.result.current.setPan(origin); view.result.current.setZoom(zoom); });
  const center = { x: 400, y: 300 };
  const world = { x: (center.x - origin.x) / (zoom / 100), y: (center.y - origin.y) / (zoom / 100) };
  act(() => view.result.current[action]());
  const scale = view.result.current.zoomRef.current / 100;
  expect((center.x - view.result.current.panRef.current.x) / scale).toBeCloseTo(world.x, 8);
  expect((center.y - view.result.current.panRef.current.y) / scale).toBeCloseTo(world.y, 8);
  finishMobileFrames();
  expect(view.result.current.zoom).toBe(view.result.current.zoomRef.current);
});
