/** @fileoverview Применение точных видимых подучастков к SVG-копиям одной связи без изменения её источника. */
import { clipCubicPath, type ClippedCubicPath } from './clip-connection-cubic';
import { applyClippedConnectionPath } from './apply-clipped-connection-path';
import type { ConnectionBounds } from './connection-viewport-geometry';

/** Последнее представление привязано к DOM-связи, а не ко всем положениям камеры. */
interface EdgeClipCache {
  /** Исходная геометрия, сохраняемая React. */ source: string;
  /** Единственный последний прямоугольник отсечения. */ viewport: string;
  /** Точные видимые подучастки и длины исходного пунктира. */ result: ClippedCubicPath;
}
/** Удаление DOM-связи освобождает также её представление. */
const clips = new WeakMap<SVGElement, EdgeClipCache>();

/**
 * Обрезает все декоративные и интерактивные пути по одному неизменяемому источнику.
 * @param edge - Группа исходной связи или портального перехода.
 * @param viewport - Прямоугольник окна с запасом в мировых координатах.
 * @returns Полностью ли отсутствует видимая часть исходной кривой.
 */
export function clipConnectionEdge(edge: SVGElement, viewport: ConnectionBounds): boolean {
  const source = edge.getAttribute('data-canvas-edge-path');
  if (!source) return false;
  const key = `${viewport.minX},${viewport.minY},${viewport.maxX},${viewport.maxY}`;
  let cached = clips.get(edge);
  if (!cached || cached.source !== source || cached.viewport !== key) {
    cached = { source, viewport: key, result: clipCubicPath(source, viewport) };
    clips.set(edge, cached);
  }
  edge.querySelectorAll<SVGPathElement>('[data-canvas-edge-geometry]').forEach(path => {
    applyClippedConnectionPath(path, cached!.result);
  });
  return cached.result.segments.length === 0;
}
