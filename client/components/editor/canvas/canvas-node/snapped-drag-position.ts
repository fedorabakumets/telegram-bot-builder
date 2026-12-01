/** @fileoverview Привязка перемещаемого узла к сетке с сохранением точного исходного положения. */
/** Двумерная точка. */
interface Point {
  /** Горизонтальная координата. */ x: number;
  /** Вертикальная координата. */ y: number;
}
/**
 * Переводит указатель в координаты узла без измерения DOM на каждом событии.
 * @param screen - Экранные координаты указателя.
 * @param rect - Положение viewport, измеренное до начала перемещения.
 * @param pan - Актуальное смещение камеры.
 * @param zoom - Актуальный масштаб камеры в процентах.
 * @param offset - Смещение захвата относительно начала узла.
 * @param original - Точное положение до жеста, включая дробные координаты.
 * @returns Координаты узла на сетке либо исходные при возвращении указателя назад.
 */
export function snappedDragPosition(screen: Point, rect: { /** Левая граница. */ left: number; /** Верхняя граница. */ top: number },
  pan: Point, zoom: number, offset: Point, original: Point): Point {
  const x = (screen.x - rect.left - pan.x) / (zoom / 100) - offset.x;
  const y = (screen.y - rect.top - pan.y) / (zoom / 100) - offset.y;
  if (Math.abs(x - original.x) < 0.001 && Math.abs(y - original.y) < 0.001) return original;
  return { x: Math.round(x / 20) * 20, y: Math.round(y / 20) * 20 };
}
