/** @fileoverview Кэш длины кубической кривой для фазы пунктира без измерений SVG и обхода всего пути на кадр. */

/** Неизменяемые координаты начала, двух контрольных точек и конца кривой. */
type Cubic = readonly [number, number, number, number, number, number, number, number];
/** Малый участок кривой с уже вычисленной длиной префикса. */
interface LengthPiece {
  /** Начало диапазона исходного параметра. */ from: number;
  /** Конец диапазона исходного параметра. */ to: number;
  /** Геометрия участка с локальным параметром 0–1. */ curve: Cubic;
  /** Длина исходной кривой до участка. */ prefix: number;
  /** Длина участка. */ length: number;
}
/** Не удерживает удалённые геометрии связей и их таблицы длины. */
const cache = new WeakMap<Cubic, LengthPiece[]>();
/** Положительные узлы восьмиточечной квадратуры Гаусса — Лежандра. */
const GAUSS_POINTS = [0.9602898564975363, 0.7966664774136267, 0.525532409916329, 0.1834346424956498];
/** Веса симметричных пар узлов квадратуры. */
const GAUSS_WEIGHTS = [0.1012285362903763, 0.2223810344533745, 0.3137066458778873, 0.362683783378362];

/**
 * Интегрирует скорость вдоль одного малого участка, включая нелинейную параметризацию прямой.
 * @param curve - Контрольные точки малого участка.
 * @param until - Конец локального диапазона 0–1.
 * @returns Длина участка до указанной точки.
 */
function integrate(curve: Cubic, until = 1): number {
  const ax = curve[2] - curve[0]; const ay = curve[3] - curve[1];
  const bx = curve[4] - curve[2]; const by = curve[5] - curve[3];
  const cx = curve[6] - curve[4]; const cy = curve[7] - curve[5];
  let length = 0;
  for (let index = 0; index < GAUSS_POINTS.length; index++) {
    for (const sign of [-1, 1]) {
      const t = until * (1 + sign * GAUSS_POINTS[index]) / 2;
      const u = 1 - t;
      length += GAUSS_WEIGHTS[index] * 3 * Math.hypot(u * u * ax + 2 * u * t * bx + t * t * cx,
        u * u * ay + 2 * u * t * by + t * t * cy);
    }
  }
  return length * until / 2;
}

/**
 * Делит геометрию пополам методом де Кастельжо, не изменяя исходный массив.
 * @param curve - Контрольные точки кривой.
 * @returns Две геометрически точные половины.
 */
function split(curve: Cubic): [Cubic, Cubic] {
  const ax = (curve[0] + curve[2]) / 2; const ay = (curve[1] + curve[3]) / 2;
  const bx = (curve[2] + curve[4]) / 2; const by = (curve[3] + curve[5]) / 2;
  const cx = (curve[4] + curve[6]) / 2; const cy = (curve[5] + curve[7]) / 2;
  const dx = (ax + bx) / 2; const dy = (ay + by) / 2;
  const ex = (bx + cx) / 2; const ey = (by + cy) / 2;
  const fx = (dx + ex) / 2; const fy = (dy + ey) / 2;
  return [[curve[0], curve[1], ax, ay, dx, dy, fx, fy], [fx, fy, ex, ey, cx, cy, curve[6], curve[7]]];
}

/**
 * Один раз строит адаптивную таблицу длины с пределом 4096 участков.
 * @param curve - Неизменяемая исходная кривая.
 * @returns Упорядоченные участки с длинами префиксов.
 */
function buildLookup(curve: Cubic): LengthPiece[] {
  const pieces: LengthPiece[] = [];
  let prefix = 0;
  /** Уточняет только криволинейные участки; допустимая ошибка распределена по параметру. */
  const visit = (part: Cubic, from: number, to: number, depth: number) => {
    const chord = Math.hypot(part[6] - part[0], part[7] - part[1]);
    const polygon = Math.hypot(part[2] - part[0], part[3] - part[1])
      + Math.hypot(part[4] - part[2], part[5] - part[3]) + Math.hypot(part[6] - part[4], part[7] - part[5]);
    if (depth >= 12 || polygon - chord <= 0.02 * (to - from)) {
      const length = integrate(part);
      pieces.push({ from, to, curve: part, prefix, length }); prefix += length;
      return;
    }
    const [left, right] = split(part); const middle = (from + to) / 2;
    visit(left, from, middle, depth + 1); visit(right, middle, to, depth + 1);
  };
  visit(curve, 0, 1, 0);
  return pieces;
}

/**
 * Находит длину от начала исходной кривой до параметра без DOM getTotalLength/getPointAtLength.
 * @param curve - Неизменяемая исходная геометрия, используемая ключом слабого кэша.
 * @param t - Параметр исходной кривой от 0 до 1.
 * @returns Неотрицательная длина префикса в мировых координатах для положительного dashoffset.
 */
export function cubicPrefixLength(curve: Cubic, t: number): number {
  if (!Number.isFinite(t) || t <= 0) return 0;
  let pieces = cache.get(curve);
  if (!pieces) { pieces = buildLookup(curve); cache.set(curve, pieces); }
  const last = pieces[pieces.length - 1];
  if (t >= 1) return last.prefix + last.length;
  let low = 0; let high = pieces.length - 1;
  while (low < high) {
    const middle = (low + high) >>> 1;
    if (pieces[middle].to < t) low = middle + 1; else high = middle;
  }
  const piece = pieces[low];
  return piece.prefix + integrate(piece.curve, (t - piece.from) / (piece.to - piece.from));
}
