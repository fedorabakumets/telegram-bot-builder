/** @fileoverview Регрессии длины префикса: нелинейная прямая, возвратная кривая и длинные мировые связи. */
import { expect, it } from 'vitest';
import { cubicPrefixLength } from '../canvas-node/connection-curve-length';

/** Контрольные точки проверяемого кубического пути. */
type Cubic = Parameters<typeof cubicPrefixLength>[0];

/**
 * Вычисляет независимую эталонную длину через мелкую ломаную, без квадратуры проверяемой реализации.
 * @param curve - Геометрия кривой.
 * @param until - Конечный параметр.
 * @returns Длина префикса с малой ошибкой аппроксимации.
 */
function referenceLength(curve: Cubic, until: number): number {
  let length = 0; let x = curve[0]; let y = curve[1];
  for (let index = 1; index <= 30000; index++) {
    const t = until * index / 30000; const u = 1 - t;
    const nextX = u ** 3 * curve[0] + 3 * u * u * t * curve[2] + 3 * u * t * t * curve[4] + t ** 3 * curve[6];
    const nextY = u ** 3 * curve[1] + 3 * u * u * t * curve[3] + 3 * u * t * t * curve[5] + t ** 3 * curve[7];
    length += Math.hypot(nextX - x, nextY - y); x = nextX; y = nextY;
  }
  return length;
}

it('не интерполирует длину линейно по t для геометрически прямой кубики с нелинейной скоростью', () => {
  const curve = Object.freeze([0, 0, 0, 0, 0, 0, 100000, 0] as const);
  expect(cubicPrefixLength(curve, 0.2)).toBeCloseTo(800, 8);
  expect(cubicPrefixLength(curve, 0.5)).toBeCloseTo(12500, 8);
  expect(cubicPrefixLength(curve, 1)).toBeCloseTo(100000, 8);
  expect(curve).toEqual([0, 0, 0, 0, 0, 0, 100000, 0]);
});

/** Изогнутые и возвратные мировые связи для независимой проверки длины. */
const curves: Cubic[] = [
  [0, 0, 100, 0, -100, 0, 0, 0],
  [0, 0, 0, 60000, 1600, 0, 1600, 60000],
  [0, 0, 900, -800, -500, 1400, 1000, 1000],
];
it.each(curves.map(curve => ({ curve })))('сохраняет фазу на кривой с изменением направления $curve', ({ curve }) => {
  for (const t of [0.13, 0.37, 0.61, 0.91, 1]) {
    expect(Math.abs(cubicPrefixLength(curve, t) - referenceLength(curve, t))).toBeLessThan(0.01);
  }
});

it('возвращает монотонные длины повторных префиксов и обрабатывает границы диапазона', () => {
  const curve = Object.freeze([10, 20, -900, 60000, 900, -60000, 100, 200] as const);
  let previous = 0;
  for (let index = 0; index <= 100; index++) {
    const current = cubicPrefixLength(curve, index / 100);
    expect(current).toBeGreaterThanOrEqual(previous); previous = current;
  }
  expect(cubicPrefixLength(curve, -1)).toBe(0);
  expect(cubicPrefixLength(curve, Number.NaN)).toBe(0);
  expect(cubicPrefixLength(curve, 2)).toBe(cubicPrefixLength(curve, 1));
});
