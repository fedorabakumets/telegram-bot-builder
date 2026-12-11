/** @fileoverview Поиск свободного места для добавления операции из палитры на активный лист. */
import type { Node } from '@shared/schema';
import { DEFAULT_NODE_SIZE } from '../canvas/canvas/canvas-overview-geometry';
import type { CullNodeSize } from '../canvas/canvas/cull-canvas-nodes';

/** Видимая или занятая прямоугольная область в координатах холста. */
export interface PlacementRect {
  /** Левая граница. */
  left: number;
  /** Верхняя граница. */
  top: number;
  /** Правая граница. */
  right: number;
  /** Нижняя граница. */
  bottom: number;
}

/** Отступ оставляет свободными порты и кнопки по краям карточки. */
const gap = 24;

/**
 * Выбирает ближайшую свободную координату по горизонтали для конкретной строки.
 * @param anchor - Желаемый левый край новой карточки.
 * @param obstacles - Интервалы запрещённых координат, упорядоченные по началу.
 * @param y - Верхняя граница новой карточки.
 * @returns Свободная координата с наименьшим смещением.
 */
function freeX(anchor: number, obstacles: PlacementRect[], y: number) {
  let start = -Infinity;
  let end = -Infinity;
  for (const rect of obstacles) {
    if (y <= rect.top || y >= rect.bottom) continue;
    if (rect.left >= end) {
      if (anchor > start && anchor < end) break;
      if (rect.left >= anchor) return anchor;
      start = rect.left;
    }
    end = Math.max(end, rect.right);
  }
  if (anchor <= start || anchor >= end) return anchor;
  return anchor - start < end - anchor ? start : end;
}

/**
 * Ищет горизонтальный промежуток в центре и у границ занятых карточек текущего листа.
 * @param nodes - Последнее состояние узлов, включая добавленные в том же кадре.
 * @param sizes - Измеренные размеры карточек листа.
 * @param view - Доступная пользователю часть холста.
 * @returns Координаты свободной позиции для левого верхнего угла.
 */
export function placeCollectionNode(nodes: readonly Pick<Node, 'id' | 'position'>[], sizes: ReadonlyMap<string, CullNodeSize>, view: PlacementRect) {
  const { width, height } = DEFAULT_NODE_SIZE;
  const x = (view.left + view.right - width) / 2;
  const y = (view.top + view.bottom - height) / 2;
  const row = (n: number) => Math.min(Math.max(n, view.top), Math.max(view.top, view.bottom - height));
  const obstacles = nodes.map(node => {
    const size = sizes.get(node.id) ?? DEFAULT_NODE_SIZE;
    return { left: node.position.x - width - gap, right: node.position.x + size.width + gap,
      top: node.position.y - height - gap, bottom: node.position.y + size.height + gap };
  }).sort((a, b) => a.left - b.left);
  const rows = new Set([y, row(view.top), row(view.bottom)]);
  let nearestAbove = -Infinity;
  let nearestBelow = Infinity;
  for (const rect of obstacles) {
    if (rect.left >= view.right || rect.right <= view.left - width) continue;
    if (rect.top >= view.top && rect.top <= view.bottom) rows.add(rect.top);
    if (rect.bottom >= view.top && rect.bottom <= view.bottom) rows.add(rect.bottom);
    if (rect.top < view.top) nearestAbove = Math.max(nearestAbove, rect.top);
    if (rect.bottom > view.bottom) nearestBelow = Math.min(nearestBelow, rect.bottom);
  }
  if (Number.isFinite(nearestAbove)) rows.add(nearestAbove);
  if (Number.isFinite(nearestBelow)) rows.add(nearestBelow);
  let best = { x, y };
  let bestOverflow = Infinity;
  let bestDistance = Infinity;
  for (const cy of rows) {
    const cx = freeX(x, obstacles, cy);
    const overflow = Math.max(view.left - cx, 0) + Math.max(cx + width - view.right, 0)
      + Math.max(view.top - cy, 0) + Math.max(cy + height - view.bottom, 0);
    const distance = (cx - x) ** 2 + (cy - y) ** 2;
    if (overflow < bestOverflow || (overflow === bestOverflow && distance < bestDistance)) {
      best = { x: cx, y: cy }; bestOverflow = overflow; bestDistance = distance;
    }
  }
  return best;
}
