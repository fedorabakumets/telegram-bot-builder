/** @fileoverview Проверки ограниченного охвата программной камеры без мирового длинного пунктира. */
import { expect, it } from 'vitest';
import { connectionAnimationViewport, connectionCameraViewport } from '../canvas-node/connection-animation-viewport';

/** Постоянное окно для сравнения промежуточных камер. */
const size = { width: 800, height: 600 };

it('объединяет старое и новое окно, включая все промежуточные положительные масштабы', () => {
  const next = { x: -300, y: 120 };
  const result = connectionAnimationViewport('translate(100px, -50px) scale(1)', next, 80, size);
  expect(result.animate).toBe(true);
  for (let step = 0; step <= 20; step++) {
    const t = step / 20;
    const viewport = connectionCameraViewport({ x: 100 + (next.x - 100) * t,
      y: -50 + (next.y + 50) * t }, 100 - 20 * t, size);
    expect(viewport.minX).toBeGreaterThanOrEqual(result.viewport.minX - 1e-7);
    expect(viewport.minY).toBeGreaterThanOrEqual(result.viewport.minY - 1e-7);
    expect(viewport.maxX).toBeLessThanOrEqual(result.viewport.maxX + 1e-7);
    expect(viewport.maxY).toBeLessThanOrEqual(result.viewport.maxY + 1e-7);
  }
});

it.each(['', 'none', 'translate(NaNpx, 0px) scale(1)', 'translate(0px, 0px) scale(0)'])(
  'не анимирует неизвестную старую камеру %s', previous => {
    const result = connectionAnimationViewport(previous, { x: 0, y: 0 }, 100, size);
    expect(result).toEqual({ animate: false, viewport: connectionCameraViewport({ x: 0, y: 0 }, 100, size) });
  },
);

it('далёкий перенос и резкая смена масштаба не расширяют область более трёх размеров окна', () => {
  for (const previous of ['translate(100000px, 0px) scale(1)', 'translate(0px, 0px) scale(0.01)']) {
    const result = connectionAnimationViewport(previous, { x: 0, y: 0 }, 100, size);
    expect(result.animate).toBe(false);
    expect(result.viewport).toEqual(connectionCameraViewport({ x: 0, y: 0 }, 100, size));
  }
});

it('быстрая повторная фокусировка сохраняет ещё актуальное первое окно', () => {
  const first = connectionAnimationViewport('translate(100px, 0px) scale(1)', { x: -300, y: 0 }, 100, size);
  const next = connectionAnimationViewport('translate(-300px, 0px) scale(1)', { x: -600, y: 0 }, 100, size, first.viewport);
  expect(next.animate).toBe(true);
  expect(next.viewport.minX).toBe(first.viewport.minX);
  expect(next.viewport.maxX).toBeGreaterThan(first.viewport.maxX);
});
