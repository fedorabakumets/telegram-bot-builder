/** @fileoverview Независимые регрессии настоящей обрезки Безье: пересечения, непрерывность и ограниченная геометрия. */
import { expect, it } from 'vitest';
import { clipCubicPath } from '../canvas-node/clip-connection-cubic';
import { bezierPoint, readBezierSegments } from './bezier-test-geometry';

/** Видимая область без дополнительного запаса: все ожидания заданы в мировых координатах. */
const rectangle = { minX: 0, minY: 0, maxX: 800, maxY: 600 };

it('полностью внутренняя кривая сохраняется без изменения исходного d и параметров', () => {
  const d = 'M 20,40 C 120,50 240,60 320,180';
  const clipped = clipCubicPath(d, rectangle);
  expect(clipped.d).toBe(d); expect(clipped.unchanged).toBe(true); expect(clipped.endVisible).toBe(true);
  expect(clipped.segments).toHaveLength(1);
  expect([clipped.segments[0].t0, clipped.segments[0].t1]).toEqual([0, 1]);
});

it('полностью внешняя кривая не оставляет ни огромного d, ни ложного конечного маркера', () => {
  const clipped = clipCubicPath('M 10000,10000 C 10100,10000 10400,10100 10500,10100', rectangle);
  expect(clipped.d).toBe(''); expect(clipped.segments).toHaveLength(0); expect(clipped.endVisible).toBe(false);
});

it('сохраняет видимую дугу при обоих концах снаружи и находит точные пересечения границ', () => {
  const clipped = clipCubicPath('M -1000,-1000 C 0,1000 1000,1000 2000,-1000', rectangle);
  expect(clipped.segments).toHaveLength(1); expect(clipped.endVisible).toBe(false);
  const segment = clipped.segments[0]; const points = readBezierSegments(segment.d)[0].points;
  expect(segment.t0).toBeCloseTo(1 / 3, 8); expect(segment.t1).toBeCloseTo(0.6, 8);
  expect(points[0].x).toBeCloseTo(0, 2); expect(points[0].y).toBeCloseTo(1000 / 3, 2);
  expect(points[3].x).toBeCloseTo(800, 2); expect(points[3].y).toBeCloseTo(440, 2);
});

it('все точки обрезанного сегмента остаются на исходной кривой, а не на аппроксимирующей хорде', () => {
  const d = 'M -1000,-1000 C 0,1000 1000,1000 2000,-1000';
  const original = readBezierSegments(d)[0].points;
  const clipped = clipCubicPath(d, rectangle);
  for (const segment of clipped.segments) {
    const points = readBezierSegments(segment.d)[0].points;
    for (const u of [0, 0.125, 0.25, 0.5, 0.75, 0.875, 1]) {
      const actual = bezierPoint(points, u); const expected = bezierPoint(original, segment.t0 + (segment.t1 - segment.t0) * u);
      expect(Math.hypot(actual.x - expected.x, actual.y - expected.y)).toBeLessThan(0.01);
    }
  }
});

it('касательная на входе и выходе сохраняет направление исходной дуги', () => {
  const segment = clipCubicPath('M -1000,-1000 C 0,1000 1000,1000 2000,-1000', rectangle).segments[0];
  const points = readBezierSegments(segment.d)[0].points;
  const startSlope = (points[1].y - points[0].y) / (points[1].x - points[0].x);
  const endSlope = (points[3].y - points[2].y) / (points[3].x - points[2].x);
  expect(startSlope).toBeCloseTo((6000 - 12000 * segment.t0) / 3000, 4);
  expect(endSlope).toBeCloseTo((6000 - 12000 * segment.t1) / 3000, 4);
});

it('три видимых интервала остаются раздельными подконтурами без соединяющих невидимые промежутки хорд', () => {
  const d = 'M 0,300 C 300,2000 600,-1400 900,300';
  const clipped = clipCubicPath(d, { ...rectangle, maxX: 900 });
  expect(clipped.segments).toHaveLength(3); expect(clipped.endVisible).toBe(true);
  expect(new Set(readBezierSegments(clipped.d).map(segment => segment.subpath)).size).toBe(3);
  const original = readBezierSegments(d)[0].points;
  for (const segment of clipped.segments) {
    const points = readBezierSegments(segment.d)[0].points;
    const expected = bezierPoint(original, segment.t0);
    expect(Math.hypot(points[0].x - expected.x, points[0].y - expected.y)).toBeLessThan(0.01);
  }
  expect(clipped.segments[0].t1).toBeLessThan(clipped.segments[1].t0);
  expect(clipped.segments[1].t1).toBeLessThan(clipped.segments[2].t0);
});

it('дальний горизонтальный путь оставляет в d только ограниченные viewport управляющие точки', () => {
  const clipped = clipCubicPath('M -1000000,300 C -333333.333333,300 333333.333333,300 1000000,300', rectangle);
  expect(clipped.segments).toHaveLength(1); expect(clipped.endVisible).toBe(false);
  const points = readBezierSegments(clipped.d)[0].points;
  expect(points[0].x).toBeCloseTo(0, 2); expect(points[3].x).toBeCloseTo(800, 2);
  for (const point of points) {
    expect(point.x).toBeGreaterThanOrEqual(-0.01); expect(point.x).toBeLessThanOrEqual(800.01);
    expect(point.y).toBeCloseTo(300, 2);
  }
});
