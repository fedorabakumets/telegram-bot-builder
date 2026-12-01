/** @fileoverview Полный маршрут через 124 карточки сохраняет 62 изображения и клавиатуры без повторного монтажа. */
import { cleanup } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { retentionMediaFixture } from './canvas-retention-media-fixture';
import { OverviewSizeObserver } from './node-overview-fixture';

beforeEach(() => vi.stubGlobal('ResizeObserver', OverviewSizeObserver));
afterEach(() => { cleanup(); vi.restoreAllMocks(); vi.unstubAllGlobals(); });

it('после прогрева полного листа три прохода сохраняют каждое изображение и порт 62 пар', () => {
  const view = retentionMediaFixture(124, false, true, 33);
  /** Доходит за последний ряд, проходя все обязательные карточки только настоящей камерой. */
  const cycle = () => {
    for (let step = 0; step <= 40; step++) view.camera(-step * 240);
    for (let step = 40; step >= 0; step--) view.camera(-step * 240);
  };
  cycle();
  expect(view.spatialStore.getSnapshot()?.size).toBe(124);
  /** Один обход большого DOM сохраняет строгость проверки, не повторяя общий CSS-поиск для каждого ID. */
  const cards = [...view.container.querySelectorAll<HTMLElement>('[data-canvas-node-wrap]')]
    .map(wrap => wrap.querySelector<HTMLElement>('[data-canvas-node]')!);
  expect(cards).toHaveLength(124);
  const images = cards.map(card => card.querySelector('img'));
  const ports = cards.map(card => card.querySelector('[data-button-id]'));
  expect(images.filter(Boolean)).toHaveLength(62);
  for (let repetition = 0; repetition < 3; repetition++) {
    cycle();
    expect(view.spatialStore.getSnapshot()?.size).toBe(124);
    cards.forEach((card, index) => {
      expect(view.container.contains(card)).toBe(true);
      /** Все тела сохранены, но только свежие видимые карточки раскрыты визуально. */
      expect(card.querySelector('[data-canvas-rich-details]')).not.toBeNull();
      expect(card.querySelector('img')).toBe(images[index]);
      expect(card.querySelector('[data-button-id]')).toBe(ports[index]);
    });
  }
  expect(JSON.stringify(view.nodes)).toBe(view.original);
  expect(JSON.stringify([...view.sizes])).toBe(view.originalSizes);
  expect(view.edit).not.toHaveBeenCalled();
}, 60000);
