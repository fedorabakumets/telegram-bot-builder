/** @fileoverview Проверка сетки и точного возврата узла с дробными исходными координатами. */
import { expect, it } from 'vitest';
import { snappedDragPosition } from './snapped-drag-position';

it('сохраняет дробную исходную точку при возвращении указателя, не сдвигая узел на соседнюю сетку', () => {
  const original = { x: 299.2225353293623, y: 290.1949178718801 };
  const rect = { left: 80, top: 100 };
  const pan = { x: 30, y: -40 };
  const offset = { x: 15, y: 20 };
  const screen = { x: rect.left + pan.x + (original.x + offset.x) * 0.58,
    y: rect.top + pan.y + (original.y + offset.y) * 0.58 };
  expect(snappedDragPosition(screen, rect, pan, 58, offset, original)).toBe(original);
  expect(snappedDragPosition({ x: screen.x + 30, y: screen.y + 20 }, rect, pan, 58, offset, original))
    .toEqual({ x: 360, y: 320 });
});
