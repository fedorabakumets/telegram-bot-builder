/** @fileoverview Консервативные границы кривых связей без DOM-измерений и потери пересечений видимой области. */

/** Границы фигуры в координатах холста. */
export interface ConnectionBounds {
  /** Левая граница. */ minX: number;
  /** Верхняя граница. */ minY: number;
  /** Правая граница. */ maxX: number;
  /** Нижняя граница. */ maxY: number;
}

/**
 * Строит консервативную оболочку по всем четырём точкам кубической кривой.
 * @param d - Путь вида M x,y C x,y x,y x,y.
 * @param padding - Запас под толщину, стрелки и свечение в координатах холста.
 * @returns Границы; неизвестный формат не ограничивается для сохранения видимости.
 */
export function cubicPathBounds(d: string, padding = 16): ConnectionBounds | undefined {
  const values = d.match(/[-+]?(?:\d*\.)?\d+(?:e[-+]?\d+)?/gi)?.map(Number);
  if (!values || values.length !== 8 || values.some(value => !Number.isFinite(value))) return;
  const xs = values.filter((_, index) => index % 2 === 0);
  const ys = values.filter((_, index) => index % 2 === 1);
  return { minX: Math.min(...xs) - padding, minY: Math.min(...ys) - padding,
    maxX: Math.max(...xs) + padding, maxY: Math.max(...ys) + padding };
}

/**
 * Проверяет пересечение всей кривой, не полагаясь только на положения её концов.
 * @param bounds - Консервативные границы пути.
 * @param pan - Смещение камеры в пикселях экрана.
 * @param zoom - Масштаб в процентах.
 * @param width - Ширина видимой области в пикселях.
 * @param height - Высота видимой области в пикселях.
 * @param margin - Запас видимости в экранных пикселях.
 * @returns Нужно ли оставлять путь в отрисовке.
 */
export function boundsIntersectViewport(bounds: ConnectionBounds | undefined, pan: { x: number; y: number },
  zoom: number, width: number, height: number, margin = 64): boolean {
  if (!bounds || zoom <= 0 || width <= 0 || height <= 0) return true;
  const scale = zoom / 100;
  return bounds.maxX >= (-pan.x - margin) / scale && bounds.minX <= (width - pan.x + margin) / scale
    && bounds.maxY >= (-pan.y - margin) / scale && bounds.minY <= (height - pan.y + margin) / scale;
}

/**
 * Кодирует границы один раз при построении пути для обновлений камеры без React.
 * @param d - Исходная геометрия связи.
 * @returns Атрибут границ либо отсутствие ограничения для неизвестного формата.
 */
export function connectionBoundsAttribute(d: string): string | undefined {
  const bounds = cubicPathBounds(d);
  return bounds ? `${bounds.minX} ${bounds.minY} ${bounds.maxX} ${bounds.maxY}` : undefined;
}
