/** @fileoverview Независимая математика тестов обрезки: чтение SVG-кубик и вычисление точек исходной кривой. */

/** Двумерная точка исходной или обрезанной кривой. */
export interface BezierPoint {
  /** Мировая координата по X. */ x: number;
  /** Мировая координата по Y. */ y: number;
}
/** Один самостоятельный кубический сегмент SVG. */
export interface BezierSegment {
  /** Начальная точка и три управляющие точки кубики. */ points: [BezierPoint, BezierPoint, BezierPoint, BezierPoint];
  /** Номер подконтура для различения разрывов видимой кривой. */ subpath: number;
}

/**
 * Читает абсолютные M/C-команды, не используя функции production-реализации обрезки.
 * @param d - Готовый путь SVG.
 * @returns Самостоятельные кубики с сохранёнными границами подконтуров.
 */
export function readBezierSegments(d: string): BezierSegment[] {
  const tokens = d.match(/[a-z]|[-+]?(?:\d*\.)?\d+(?:e[-+]?\d+)?/gi) ?? [];
  const result: BezierSegment[] = []; let index = 0; let current = { x: 0, y: 0 }; let subpath = -1;
  while (index < tokens.length) {
    const command = tokens[index++];
    if (command === 'M') {
      current = { x: Number(tokens[index++]), y: Number(tokens[index++]) }; subpath++; continue;
    }
    if (command !== 'C') throw new Error(`Неожиданная SVG-команда ${command}`);
    const control1 = { x: Number(tokens[index++]), y: Number(tokens[index++]) };
    const control2 = { x: Number(tokens[index++]), y: Number(tokens[index++]) };
    const end = { x: Number(tokens[index++]), y: Number(tokens[index++]) };
    result.push({ points: [current, control1, control2, end], subpath }); current = end;
  }
  return result;
}

/**
 * Вычисляет точку исходной кубической кривой через полином Бернштейна.
 * @param points - Четыре точки одной кубики.
 * @param t - Параметр от нуля до единицы.
 * @returns Точка в исходных мировых координатах.
 */
export function bezierPoint(points: BezierSegment['points'], t: number): BezierPoint {
  const u = 1 - t;
  const weights = [u ** 3, 3 * u ** 2 * t, 3 * u * t ** 2, t ** 3];
  return points.reduce((point, next, index) => ({ x: point.x + next.x * weights[index], y: point.y + next.y * weights[index] }), { x: 0, y: 0 });
}
