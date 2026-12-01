/** @fileoverview Независимая точная длина горизонтальной кубической кривой с поворотами для проверки фазы SVG-пунктира. */
import { pathCoordinates } from './clipped-connection-fixture';

/**
 * Находит длину префикса до видимого сегмента по аналитическим экстремумам X.
 * Не использует рабочие функции отсечения или вычисления длины.
 * @param original - Неизменённый путь целой связи.
 * @param segment - Один фактически рисуемый сегмент.
 * @returns Длина префикса в мировых координатах.
 */
export function horizontalPrefixLength(original: string, segment: string): number {
  const [p0, , p1, , p2, , p3] = pathCoordinates(original);
  const points = pathCoordinates(segment);
  const start = points[0]; const increasing = points[6] > start;
  const a = -p0 + 3 * p1 - 3 * p2 + p3;
  const b = 3 * p0 - 6 * p1 + 3 * p2;
  const c = -3 * p0 + 3 * p1;
  const discriminant = 4 * b * b - 12 * a * c;
  const roots = discriminant < 0 ? [] : [(-2 * b - Math.sqrt(discriminant)) / (6 * a), (-2 * b + Math.sqrt(discriminant)) / (6 * a)];
  const intervals = [0, ...roots.filter(value => value > 0 && value < 1).sort((left, right) => left - right), 1];
  /** Вычисляет мировую координату исходной кривой.
   * @param t - Параметр Безье.
   * @returns Координата по X.
   */
  const x = (t: number) => ((a * t + b) * t + c) * t + p0;
  let prefix = 0;
  for (let index = 1; index < intervals.length; index++) {
    let low = intervals[index - 1]; let high = intervals[index];
    const first = x(low); const last = x(high);
    if ((last > first) !== increasing || start < Math.min(first, last) - 0.001 || start > Math.max(first, last) + 0.001) {
      prefix += Math.abs(last - first); continue;
    }
    for (let iteration = 0; iteration < 70; iteration++) {
      const middle = (low + high) / 2;
      if ((x(middle) < start) === increasing) low = middle;
      else high = middle;
    }
    return prefix + Math.abs(x((low + high) / 2) - first);
  }
  throw new Error('Видимый сегмент не соответствует исходной горизонтальной кривой');
}
