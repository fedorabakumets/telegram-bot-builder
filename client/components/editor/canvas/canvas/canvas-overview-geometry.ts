/** @fileoverview Приближённая геометрия ещё не измеренных обзорных карточек без изменения реального кэша. */
import type { CullNodeSize } from './cull-canvas-nodes';

/** Неизменная общая оценка сохраняет memo неизвестных карточек при измерении другой ноды. */
export const DEFAULT_NODE_SIZE = Object.freeze({ width: 320, height: 200 });

/**
 * Дополняет геометрию неизвестных карточек, отдавая приоритет реальным измерениям.
 * @param nodes - Узлы текущего листа.
 * @param measured - Ненулевые размеры из настоящих карточек.
 * @returns Отдельная карта для обзорных карточек и линий; исходный кэш остаётся прежним.
 */
export function canvasOverviewGeometry(nodes: readonly { /** Идентификатор узла. */ id: string }[], measured: ReadonlyMap<string, CullNodeSize>): Map<string, CullNodeSize> {
  const geometry = new Map(measured);
  for (const node of nodes) {
    const size = geometry.get(node.id);
    if (!size || size.width <= 0 || size.height <= 0) {
      geometry.set(node.id, DEFAULT_NODE_SIZE);
    }
  }
  return geometry;
}
