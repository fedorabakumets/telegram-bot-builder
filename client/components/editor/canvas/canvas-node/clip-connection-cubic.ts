/** @fileoverview Точное отсечение кривых связей через подучастки Безье без изменения исходного проекта. */
import type { ConnectionBounds } from './connection-viewport-geometry';
import { cubicBoundaryRoots, cubicCoordinate } from './connection-cubic-roots';
import { cubicPrefixLength } from './connection-curve-length';

/** Четыре контрольные точки исходной кубической кривой. */
export type ConnectionCubic = readonly [number, number, number, number, number, number, number, number];
/** Один непрерывный видимый участок с фазой исходного пунктира. */
export interface ClippedCubicSegment {
  /** Геометрия подучастка в мировых координатах. */ d: string;
  /** Начальный параметр исходной кривой. */ t0: number;
  /** Конечный параметр исходной кривой. */ t1: number;
  /** Длина исходной кривой до начала участка. */ prefixLength: number;
}
/** Представление кривой исключительно для слоя отрисовки. */
export interface ClippedCubicPath {
  /** Все видимые подучастки; исходная строка сохраняется для полностью видимой кривой. */ d: string;
  /** Не требуется менять исходные SVG-атрибуты. */ unchanged: boolean;
  /** Отдельные участки нужны для независимой фазы пунктира и правильной стрелки. */ segments: ClippedCubicSegment[];
  /** Видна ли настоящая конечная точка исходной связи. */ endVisible: boolean;
}
/** Ограниченный кэш разбора исходной строки, не зависящий от перемещения камеры. */
const curves = new Map<string, ConnectionCubic>();

/**
 * Разбивает кубическую кривую на две точные кривые алгоритмом де Кастельжо.
 * @param curve - Контрольные точки исходного участка.
 * @param t - Параметр разделения.
 * @returns Левая и правая кривые.
 */
function splitCubic(curve: ConnectionCubic, t: number): [ConnectionCubic, ConnectionCubic] {
  let level = Array.from({ length: 4 }, (_, index) => [curve[index * 2], curve[index * 2 + 1]]);
  const left = [level[0]]; const right = [level[3]];
  while (level.length > 1) {
    level = level.slice(1).map((point, index) => [
      level[index][0] + (point[0] - level[index][0]) * t,
      level[index][1] + (point[1] - level[index][1]) * t,
    ]);
    left.push(level[0]); right.push(level[level.length - 1]);
  }
  return [left.flat() as unknown as ConnectionCubic, right.reverse().flat() as unknown as ConnectionCubic];
}

/**
 * Формирует точный SVG-путь для заданного интервала исходной кривой.
 * @param curve - Исходная геометрия.
 * @param t0 - Начало интервала.
 * @param t1 - Конец интервала.
 * @returns Строка кубической кривой с сохранённой формой.
 */
function segmentPath(curve: ConnectionCubic, t0: number, t1: number): string {
  const left = t1 === 1 ? curve : splitCubic(curve, t1)[0];
  const part = t0 === 0 ? left : splitCubic(left, t0 / t1)[1];
  return `M ${part[0]},${part[1]} C ${part[2]},${part[3]} ${part[4]},${part[5]} ${part[6]},${part[7]}`;
}

/**
 * Убирает невидимые длинные участки пунктира до передачи геометрии SVG-растеризатору.
 * @param d - Неизменяемый исходный путь связи.
 * @param rect - Прямоугольник окна с запасом в координатах холста.
 * @returns Точные видимые участки и данные восстановления стрелки и фазы пунктира.
 */
export function clipCubicPath(d: string, rect: ConnectionBounds): ClippedCubicPath {
  let curve = curves.get(d);
  if (!curve) {
    const values = d.match(/[-+]?(?:\d*\.)?\d+(?:e[-+]?\d+)?/gi)?.map(Number);
    if (!values || values.length !== 8 || values.some(value => !Number.isFinite(value))) {
      return { d, unchanged: true, endVisible: true, segments: [{ d, t0: 0, t1: 1, prefixLength: 0 }] };
    }
    curve = values as unknown as ConnectionCubic;
    if (curves.size >= 2048) curves.delete(curves.keys().next().value!);
    curves.set(d, curve);
  }
  const xs = [curve[0], curve[2], curve[4], curve[6]];
  const ys = [curve[1], curve[3], curve[5], curve[7]];
  /** Проверяет мировую точку без отбрасывания граничных касаний. */
  const inside = (x: number, y: number) => x >= rect.minX - 1e-7 && x <= rect.maxX + 1e-7
    && y >= rect.minY - 1e-7 && y <= rect.maxY + 1e-7;
  const endVisible = inside(curve[6], curve[7]);
  if (xs.every((x, index) => inside(x, ys[index]))) {
    return { d, unchanged: true, endVisible, segments: [{ d, t0: 0, t1: 1, prefixLength: 0 }] };
  }
  const cuts = [0, 1, ...cubicBoundaryRoots(xs, rect.minX), ...cubicBoundaryRoots(xs, rect.maxX),
    ...cubicBoundaryRoots(ys, rect.minY), ...cubicBoundaryRoots(ys, rect.maxY)]
    .sort((left, right) => left - right).filter((value, index, list) => index === 0 || value - list[index - 1] > 1e-9);
  const intervals: Array<[number, number]> = [];
  for (let index = 1; index < cuts.length; index++) {
    const start = cuts[index - 1]; const end = cuts[index]; const middle = (start + end) / 2;
    if (!inside(cubicCoordinate(xs, middle), cubicCoordinate(ys, middle))) continue;
    const previous = intervals[intervals.length - 1];
    if (previous && start - previous[1] < 1e-9) previous[1] = end;
    else intervals.push([start, end]);
  }
  const unchanged = intervals.length === 1 && intervals[0][0] === 0 && intervals[0][1] === 1;
  const segments = intervals.map(([t0, t1]) => ({ d: unchanged ? d : segmentPath(curve!, t0, t1), t0, t1,
    prefixLength: t0 === 0 ? 0 : cubicPrefixLength(curve!, t0) }));
  return { d: segments.map(segment => segment.d).join(' '), unchanged, segments, endVisible };
}
