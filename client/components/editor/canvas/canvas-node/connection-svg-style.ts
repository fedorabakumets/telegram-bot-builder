/**
 * @fileoverview Общий стиль SVG-слоя линий на холсте
 */

import type { CSSProperties } from 'react';

/**
 * Ограниченный слой занимает только окно редактора; совместимый локальный вариант — 1×1.
 * @param zIndex - Порядок слоя среди узлов
 * @param bounded - Ограничивать растеризацию рамкой видимой области.
 * @returns Inline-стили SVG
 */
export function connectionSvgStyle(zIndex: number, bounded = false): CSSProperties {
  return {
    position: 'absolute',
    top: 0,
    left: 0,
    width: bounded ? '100%' : 1,
    height: bounded ? '100%' : 1,
    pointerEvents: 'none',
    overflow: bounded ? 'hidden' : 'visible',
    zIndex,
  };
}
