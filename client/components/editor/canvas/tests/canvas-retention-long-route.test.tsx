/** @fileoverview Повторные проходы через 22 медиа-карточки и 27 пар сообщение-клавиатура сохраняют прогретый DOM. */
import { cleanup } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { retentionMediaFixture } from './canvas-retention-media-fixture';
import { OverviewSizeObserver } from './node-overview-fixture';

beforeEach(() => vi.stubGlobal('ResizeObserver', OverviewSizeObserver));
afterEach(() => { cleanup(); vi.restoreAllMocks(); vi.unstubAllGlobals(); });

it('после прогрева сохраняет DOM и измерения при трёх дальних проходах вниз и обратно', () => {
  const measures = vi.fn(() => 16);
  vi.spyOn(HTMLElement.prototype, 'offsetWidth', 'get').mockImplementation(function (this: HTMLElement) {
    return this.hasAttribute('data-button-id') ? measures() : 16;
  });
  const view = retentionMediaFixture(22);
  for (let step = 0; step <= 32; step++) view.camera(-step * 1200);
  for (let step = 32; step >= 0; step--) view.camera(-step * 1200);
  const images = view.nodes.map((_, index) => view.card(index).querySelector('img'));
  const ports = view.nodes.map((_, index) => view.card(index).querySelector(`[data-button-id="port-${index}"]`));
  expect(images.every(Boolean)).toBe(true);
  expect(ports.every(Boolean)).toBe(true);
  const count = measures.mock.calls.length;
  for (let cycle = 0; cycle < 3; cycle++) {
    for (let step = 0; step <= 32; step++) view.camera(-step * 1200);
    expect(view.spatialStore.getSnapshot()?.size).toBe(22);
    for (let step = 32; step >= 0; step--) view.camera(-step * 1200);
    view.nodes.forEach((_, index) => {
      expect(view.card(index).querySelector('img')).toBe(images[index]);
      expect(view.card(index).querySelector(`[data-button-id="port-${index}"]`)).toBe(ports[index]);
    });
  }
  expect(measures).toHaveBeenCalledTimes(count);
  expect(JSON.stringify(view.nodes)).toBe(view.original);
  expect(view.edit).not.toHaveBeenCalled();
}, 15000);

it('удерживает рабочий набор из 27 пар сообщение-клавиатура на масштабе 33% после повторных проходов', () => {
  const view = retentionMediaFixture(54, false, true, 33);
  /** Маршрут повторяет экранные дельты реального memory-soak, а не число отдельных изображений. */
  const cycle = () => {
    for (let step = 0; step <= 32; step++) view.camera(-step * 120);
    for (let step = 32; step >= 0; step--) view.camera(-step * 120);
  };
  cycle();
  expect(view.spatialStore.getSnapshot()?.size).toBe(54);
  const media = view.nodes.map((_, index) => index % 2 === 0 ? view.card(index).querySelector('img') : null);
  expect(media.filter(Boolean)).toHaveLength(27);
  const ports = view.nodes.map((_, index) => view.card(index).querySelector('[data-button-id]'));
  for (let repetition = 0; repetition < 3; repetition++) {
    cycle();
    expect(view.spatialStore.getSnapshot()?.size).toBe(54);
    view.nodes.forEach((_, index) => {
      /** Прогрев остаётся смонтированным независимо от визуальной видимости карточки. */
      expect(view.card(index).querySelector('[data-canvas-rich-details]')).not.toBeNull();
      if (index % 2 === 0) expect(view.card(index).querySelector('img')).toBe(media[index]);
      expect(view.card(index).querySelector('[data-button-id]')).toBe(ports[index]);
    });
  }
  expect(JSON.stringify(view.nodes)).toBe(view.original);
  expect(view.edit).not.toHaveBeenCalled();
}, 15000);
