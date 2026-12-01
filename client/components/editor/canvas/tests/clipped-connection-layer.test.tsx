/** @fileoverview Независимые регрессии фактического отсечения всех SVG-ролей, фазы пунктира и конечных стрелок. */
import { cleanup } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { clippedConnectionFixture, pathCoordinates } from './clipped-connection-fixture';
import { horizontalPrefixLength } from './horizontal-curve-phase-oracle';

beforeEach(() => vi.stubGlobal('ResizeObserver', class {
  /** Известные размеры передаются камерой явно, без настоящего наблюдения. */ observe() {}
  /** Освобождает наблюдение тестового слоя. */ disconnect() {}
}));
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

it('ограничивает фактический d у line, shadow, glow и hit, сохраняя исходный путь отдельно', () => {
  const view = clippedConnectionFixture();
  const original = view.paths('line')[0].getAttribute('d')!;
  view.camera(0, 33);
  expect(view.edge.style.display).not.toBe('none');
  expect(view.edge.getAttribute('data-canvas-edge-path')).toBe(original);
  for (const role of ['line', 'shadow', 'glow', 'hit']) {
    const paths = view.paths(role);
    expect(paths.length).toBeGreaterThan(0);
    for (const path of paths) {
      const d = path.getAttribute('d')!;
      expect(d).not.toBe(original);
      const coordinates = pathCoordinates(d);
      expect(coordinates).toHaveLength(8);
      expect(coordinates.every(Number.isFinite)).toBe(true);
      const xs = coordinates.filter((_, index) => index % 2 === 0);
      expect((Math.max(...xs) - Math.min(...xs)) * 0.33).toBeLessThan(1312);
    }
  }
  view.camera(0, 1);
  expect(view.paths('line')[0].getAttribute('d')).toBe(original);
  expect(JSON.stringify(view.nodes)).toBe(view.original);
  expect(view.remove).not.toHaveBeenCalled();
});

it('не создаёт стрелку в искусственной точке отсечения и возвращает её только при видимом целевом конце', () => {
  const view = clippedConnectionFixture();
  const marker = view.paths('line')[0].getAttribute('marker-end');
  expect(marker).toContain('arrow-auto-active');
  view.camera(0, 33);
  expect(view.paths('line').every(path => !path.getAttribute('marker-end'))).toBe(true);
  view.camera(-1600, 33);
  const lines = view.paths('line');
  const marked = lines.filter(path => path.getAttribute('marker-end'));
  expect(marked).toHaveLength(1);
  expect(marked[0].getAttribute('marker-end')).toBe(marker);
  const end = pathCoordinates(marked[0].getAttribute('d')!).slice(-2);
  expect(end).toEqual([6991, 150]);
});

it('сохраняет фазу 8 5 у пунктирных ролей после удаления длинного префикса', () => {
  const view = clippedConnectionFixture();
  const start = pathCoordinates(view.paths('line')[0].getAttribute('d')!)[0];
  view.camera(0, 33);
  for (const role of ['line', 'shadow', 'glow']) {
    for (const path of view.paths(role)) {
      expect(path.getAttribute('stroke-dasharray')).toBe('8 5');
      const prefix = pathCoordinates(path.getAttribute('d')!)[0] - start;
      const offset = Number(path.getAttribute('stroke-dashoffset'));
      expect(Number.isFinite(offset)).toBe(true);
      /** Горизонтальная монотонная кривая имеет длину префикса, равную разнице X. */
      const phaseError = ((offset - prefix) % 13 + 13) % 13;
      expect(Math.min(phaseError, 13 - phaseError)).toBeLessThan(0.05);
    }
  }
});

it('оставляет проходящую через экран наклонную кубическую кривую при обоих концах снаружи', () => {
  const view = clippedConnectionFixture('curve');
  view.camera(0, 33);
  expect(view.edge.style.display).not.toBe('none');
  const paths = view.paths('line');
  expect(paths.length).toBeGreaterThan(0);
  expect(paths.some(path => /[Cc]/.test(path.getAttribute('d') ?? ''))).toBe(true);
  expect(paths.every(path => !path.getAttribute('marker-end'))).toBe(true);
  expect(JSON.stringify(view.nodes)).toBe(view.original);
});

it('сохраняет точный порт inline-кнопки и конечную точку с поправкой refX стрелки', () => {
  const view = clippedConnectionFixture('button');
  const path = view.paths('line')[0];
  const original = path.getAttribute('d')!;
  const coordinates = pathCoordinates(original);
  expect(coordinates.slice(0, 2)).toEqual([110.25, 160.5]);
  expect(coordinates.slice(-2)).toEqual([641.5, 156]);
  expect(path.getAttribute('marker-end')).toContain('arrow-button-active');
  view.camera(-400, 100);
  const marked = view.paths('line').find(segment => segment.getAttribute('marker-end'))!;
  expect(pathCoordinates(marked.getAttribute('d')!).slice(-2)).toEqual([641.5, 156]);
  expect(view.edge.getAttribute('data-canvas-edge-path')).toBe(original);
  view.camera(0, 100);
  expect(view.paths('line')[0].getAttribute('d')).toBe(original);
  expect(JSON.stringify(view.nodes)).toBe(view.original);
});

it('рисует два отдельных пересечения петляющей связи с собственной фазой каждого сегмента и без ложных стрелок', () => {
  const view = clippedConnectionFixture('loop');
  const original = view.edge.getAttribute('data-canvas-edge-path')!;
  view.camera(0, 100);
  for (const role of ['line', 'shadow', 'glow', 'hit']) {
    const paths = view.paths(role);
    expect(paths).toHaveLength(2);
    for (const path of paths) {
      const d = path.getAttribute('d')!;
      const points = pathCoordinates(d);
      expect(points).toHaveLength(8);
      const xs = points.filter((_, index) => index % 2 === 0);
      expect(Math.max(...xs) - Math.min(...xs)).toBeLessThan(1312);
      expect(path.getAttribute('marker-end')).toBeNull();
      if (role === 'hit') continue;
      const prefix = horizontalPrefixLength(original, d);
      const phaseError = ((Number(path.getAttribute('stroke-dashoffset')) - prefix) % 13 + 13) % 13;
      expect(Math.min(phaseError, 13 - phaseError)).toBeLessThan(0.05);
    }
  }
  expect(view.edge.getAttribute('data-canvas-edge-path')).toBe(original);
  expect(JSON.stringify(view.nodes)).toBe(view.original);
});
