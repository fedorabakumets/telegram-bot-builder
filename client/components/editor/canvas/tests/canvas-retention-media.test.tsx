/** @fileoverview Возврат камеры сохраняет DOM изображения и порта, а дальний переход ограничивает тёплые карточки. */
import { cleanup } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { retentionMediaFixture } from './canvas-retention-media-fixture';
import { OverviewSizeObserver } from './node-overview-fixture';

beforeEach(() => {
  OverviewSizeObserver.instances = [];
  vi.stubGlobal('ResizeObserver', OverviewSizeObserver);
});
afterEach(() => { cleanup(); vi.restoreAllMocks(); vi.unstubAllGlobals(); });

it('короткий вертикальный выход и возврат не пересоздаёт загруженный img и измеренный порт', () => {
  const portMeasure = vi.fn(() => 16);
  vi.spyOn(HTMLElement.prototype, 'offsetWidth', 'get').mockImplementation(function (this: HTMLElement) {
    return this.getAttribute('data-button-id') === 'port-0' ? portMeasure() : 16;
  });
  const view = retentionMediaFixture();
  const card = view.card(0);
  const image = card.querySelector('img')!;
  const port = card.querySelector('[data-button-id="port-0"]')!;
  expect(image).not.toBeNull(); expect(port).not.toBeNull();
  const measurements = portMeasure.mock.calls.length;
  expect(measurements).toBeGreaterThan(0);
  for (let index = 0; index < 3; index++) {
    view.camera(-1000);
    expect(view.spatialStore.getSnapshot()?.has('retained-0')).toBe(true);
    /** Прогретая карточка сохраняет полную разметку независимо от текущей камеры. */
    expect(view.card(0)).not.toHaveAttribute('data-node-overview', 'true');
    expect(view.card(0).querySelector('[data-canvas-rich-details]')).toHaveStyle({ display: 'contents' });
    expect(view.card(0).querySelector('img')).toBe(image);
    expect(view.card(0).querySelector('[data-button-id="port-0"]')).toBe(port);
    view.camera(0);
    expect(view.card(0).querySelector('img')).toBe(image);
    expect(view.card(0).querySelector('[data-button-id="port-0"]')).toBe(port);
  }
  expect(portMeasure).toHaveBeenCalledTimes(measurements);
  view.camera(-10000);
  expect(view.card(0).closest('[data-canvas-node-wrap]')).toHaveAttribute('data-canvas-culled');
  expect(view.card(0).querySelector('img')).toBe(image);
  expect(view.card(0).querySelector('[data-button-id="port-0"]')).toBe(port);
  expect(JSON.stringify(view.nodes)).toBe(view.original);
  expect(JSON.stringify([...view.sizes])).toBe(view.originalSizes);
  expect(view.edit).not.toHaveBeenCalled();
});

it('оставляет все видимые карточки и ограничивает прогретые подробности числом 128 после дальнего ухода', () => {
  const view = retentionMediaFixture(160, true);
  expect(view.container.querySelectorAll('img')).toHaveLength(160);
  view.camera(-1000);
  const warm = view.spatialStore.getSnapshot()!;
  expect(warm.size).toBeGreaterThan(0); expect(warm.size).toBeLessThanOrEqual(128);
  expect(view.container.querySelectorAll('img')).toHaveLength(warm.size);
  view.camera(0);
  expect(view.spatialStore.getSnapshot()?.size).toBe(160);
  expect(view.container.querySelectorAll('img')).toHaveLength(160);
  view.camera(-10000);
  expect(view.spatialStore.getSnapshot()?.size).toBe(128);
  expect(view.container.querySelectorAll('img')).toHaveLength(128);
  expect(JSON.stringify(view.nodes)).toBe(view.original);
  expect(JSON.stringify([...view.sizes])).toBe(view.originalSizes);
  expect(view.edit).not.toHaveBeenCalled();
});

it('новый снимок размеров после декодирования другого изображения не пересоздаёт тёплое медиа и порт', () => {
  const view = retentionMediaFixture();
  const image = view.card(0).querySelector('img')!;
  const port = view.card(0).querySelector('[data-button-id="port-0"]')!;
  view.camera(-1000);
  const changed = new Map(view.sizes);
  changed.set('retained-1', { width: 360, height: 480 });
  view.updateSizes(changed);
  expect(view.card(0).querySelector('img')).toBe(image);
  expect(view.card(0).querySelector('[data-button-id="port-0"]')).toBe(port);
  expect(JSON.stringify(view.nodes)).toBe(view.original);
  expect(JSON.stringify([...view.sizes])).toBe(view.originalSizes);
  expect(view.edit).not.toHaveBeenCalled();
});
