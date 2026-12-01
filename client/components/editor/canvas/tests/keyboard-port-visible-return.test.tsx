/** @fileoverview Точные порты прогретой клавиатуры возвращаются из offscreen без перемонтирования и подмены размеров обзором. */
import { cleanup } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { keyboardPortLodFixture } from './keyboard-port-lod-fixture';
import { OverviewSizeObserver } from './node-overview-fixture';
beforeEach(() => { OverviewSizeObserver.instances = []; vi.stubGlobal('ResizeObserver', OverviewSizeObserver); });
afterEach(() => { cleanup(); vi.restoreAllMocks(); vi.unstubAllGlobals(); });

it.each([6, 100])('offscreen→visible при%s%% сохраняет DOM и дробную геометрию при постоянном размере карточки', zoom => {
  const view = keyboardPortLodFixture();
  view.overview(zoom);
  const originalPath = view.originalPath();
  const port = view.card().querySelector<HTMLElement>('[data-button-id="next"]')!;
  const rich = port.closest<HTMLElement>('[data-canvas-rich-details]')!;
  expect(port.offsetWidth).toBe(16);
  view.camera(-10000);
  expect(rich.style.display).toBe('none');
  expect(port.isConnected).toBe(true);
  expect(port.offsetWidth).toBe(0);
  expect(view.card().offsetWidth).toBe(320);
  expect(view.card().offsetHeight).toBe(300);
  /** Нулевая запись скрытого порта не заменяет последнее точное положение и реальные размеры. */
  view.resizePort(0, 0);
  expect(view.originalPath()).toBe(originalPath);
  expect(JSON.stringify([...view.sizes])).toBe(view.originalSizes);
  view.setPortLayout(300.5, 205.25);
  view.camera(0);
  expect(view.card().querySelector('[data-button-id="next"]')).toBe(port);
  expect(rich.style.display).not.toBe('none');
  expect(port.offsetWidth).toBe(16);
  expect(view.card().offsetWidth).toBe(320);
  expect(view.card().offsetHeight).toBe(300);
  view.resizePort();
  const coordinates = view.originalPath().match(/[-+]?(?:\d*\.)?\d+(?:e[-+]?\d+)?/gi)!.map(Number);
  expect(coordinates.slice(0, 2)).toEqual([438.5, 327.25]);
  expect(JSON.stringify(view.nodes)).toBe(view.original);
  expect(JSON.stringify([...view.sizes])).toBe(view.originalSizes);
  expect(view.edit).not.toHaveBeenCalled();
});
