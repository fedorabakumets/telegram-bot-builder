/** @fileoverview Геометрия отсечения SVG: видимая кривая сохраняется даже при обоих концах за экраном. */
import { expect, it } from 'vitest';
import { boundsIntersectViewport, cubicPathBounds } from '../canvas-node/connection-viewport-geometry';

it('сохраняет кривую через центр экрана, когда оба её конца находятся выше viewport', () => {
  const bounds = cubicPathBounds('M -1000,-1000 C 0,1000 1000,1000 2000,-1000');
  expect(boundsIntersectViewport(bounds, { x: 0, y: 0 }, 100, 800, 600)).toBe(true);
});

it('исключает удалённую кривую, не пересекающую видимую область даже управляющими точками', () => {
  const bounds = cubicPathBounds('M 10000,10000 C 10100,10000 10400,10100 10500,10100');
  expect(boundsIntersectViewport(bounds, { x: 0, y: 0 }, 100, 800, 600)).toBe(false);
});

it('одна и та же мировая кривая появляется при панорамировании или отдалении без изменения координат', () => {
  const bounds = cubicPathBounds('M 2000,100 C 2100,100 2300,200 2400,200');
  expect(boundsIntersectViewport(bounds, { x: 0, y: 0 }, 100, 800, 600)).toBe(false);
  expect(boundsIntersectViewport(bounds, { x: -2000, y: 0 }, 100, 800, 600)).toBe(true);
  expect(boundsIntersectViewport(bounds, { x: 0, y: 0 }, 10, 800, 600)).toBe(true);
  expect(boundsIntersectViewport(bounds, { x: -4000, y: 0 }, 200, 800, 600)).toBe(true);
});
