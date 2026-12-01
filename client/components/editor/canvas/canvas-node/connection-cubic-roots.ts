/** @fileoverview Корни координаты кубической кривой на границах видимого прямоугольника. */

/**
 * Вычисляет координату кубической кривой в заданном параметре.
 * @param values - Четыре координаты контрольных точек.
 * @param t - Положение на кривой от нуля до единицы.
 * @returns Координата точки кривой.
 */
export function cubicCoordinate(values: readonly number[], t: number): number {
  const u = 1 - t;
  return u * u * u * values[0] + 3 * u * u * t * values[1] + 3 * u * t * t * values[2] + t * t * t * values[3];
}

/**
 * Находит все пересечения координаты с границей через монотонные участки и бисекцию.
 * @param values - Координаты четырёх контрольных точек.
 * @param boundary - Проверяемая граница прямоугольника.
 * @returns Параметры пересечений, включая касания на экстремумах.
 */
export function cubicBoundaryRoots(values: readonly number[], boundary: number): number[] {
  const a = -values[0] + 3 * values[1] - 3 * values[2] + values[3];
  const b = 3 * values[0] - 6 * values[1] + 3 * values[2];
  const c = -3 * values[0] + 3 * values[1];
  const intervals = [0, 1];
  if (Math.abs(a) < 1e-12) {
    if (Math.abs(b) > 1e-12) intervals.push(-c / (2 * b));
  } else {
    const discriminant = 4 * b * b - 12 * a * c;
    if (discriminant >= 0) {
      const root = Math.sqrt(discriminant);
      intervals.push((-2 * b - root) / (6 * a), (-2 * b + root) / (6 * a));
    }
  }
  const cuts = intervals.filter(t => t >= 0 && t <= 1).sort((left, right) => left - right);
  const roots: number[] = [];
  /** Считает расстояние координаты до проверяемой границы. */
  const value = (t: number) => cubicCoordinate(values, t) - boundary;
  for (const cut of cuts) if (Math.abs(value(cut)) < 1e-7) roots.push(cut);
  for (let index = 1; index < cuts.length; index++) {
    let low = cuts[index - 1]; let high = cuts[index];
    let lowValue = value(low);
    if (lowValue * value(high) >= 0) continue;
    for (let step = 0; step < 44; step++) {
      const middle = (low + high) / 2;
      const middleValue = value(middle);
      if (lowValue * middleValue <= 0) high = middle;
      else { low = middle; lowValue = middleValue; }
    }
    roots.push((low + high) / 2);
  }
  return roots;
}
