/** @fileoverview Точные порты, конечные стрелки и обратимость отсечения на всех контрольных масштабах Goal. */
import { cleanup } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { clippedConnectionFixture, pathCoordinates } from './clipped-connection-fixture';

beforeEach(() => vi.stubGlobal('ResizeObserver', class {
  /** Размеры изолированного окна известны явно. */ observe() {}
  /** Освобождает наблюдение при размонтировании. */ disconnect() {}
}));
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

it.each([1, 6, 14, 16, 33, 100, 200])('сохраняет точный порт и единственную настоящую стрелку при %s%% и возврате камеры', zoom => {
  const view = clippedConnectionFixture('button');
  const canonical = view.edge.getAttribute('data-canvas-edge-path')!;
  const source = pathCoordinates(canonical);
  expect(source.slice(0, 2)).toEqual([110.25, 160.5]);
  expect(source.slice(-2)).toEqual([641.5, 156]);
  /** Настоящая целевая точка остаётся в центре, даже если исходный порт ушёл за экран. */
  const x = 400 - source[6] * zoom / 100;
  view.camera(x, zoom);
  const content = view.root.querySelector<HTMLElement>('[data-canvas-content]')!;
  const world = view.root.querySelector<SVGGElement>('[data-canvas-edge-world]')!;
  expect(world.style.transform).toBe(content.style.transform);
  expect(view.edge.getAttribute('data-canvas-edge-path')).toBe(canonical);
  const arrows = view.paths('line').filter(path => path.hasAttribute('marker-end'));
  expect(arrows).toHaveLength(1);
  expect(pathCoordinates(arrows[0].getAttribute('d')!).slice(-2)).toEqual(source.slice(-2));
  for (const role of ['shadow', 'glow', 'line', 'hit']) {
    for (const path of view.paths(role)) {
      const points = pathCoordinates(path.getAttribute('d')!);
      expect(points).toHaveLength(8);
      const screenX = points.filter((_, index) => index % 2 === 0).map(value => value * zoom / 100 + x);
      expect(Math.min(...screenX)).toBeGreaterThanOrEqual(-64.001);
      expect(Math.max(...screenX)).toBeLessThanOrEqual(864.001);
    }
  }
  view.camera(0, 100);
  expect(view.paths('line')).toHaveLength(1);
  expect(view.paths('line')[0].getAttribute('d')).toBe(canonical);
  expect(view.paths('line')[0].getAttribute('marker-end')).toBe('url(#arrow-button-active)');
  expect(JSON.stringify(view.nodes)).toBe(view.original);
  expect(view.remove).not.toHaveBeenCalled();
});
