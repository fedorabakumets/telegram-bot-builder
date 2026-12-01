/** @fileoverview Перемещение одной карточки без перерендера всего холста на каждом событии указателя. */
import { useRef, type PointerEvent } from 'react';
import type { NodePos } from './use-bot-node-layout';

/** Контекст текущего жеста указателем. */
interface NodeDrag {
  /** Исходная координата указателя по X. */ x: number;
  /** Исходная координата указателя по Y. */ y: number;
  /** Исходное положение карточки. */ position: NodePos;
  /** Масштаб при начале жеста. */ scale: number;
  /** Был ли превышен порог клика. */ moved: boolean;
  /** Нижняя граница координат, сохраняемая вместе с исходным масштабом. */ minimum: NodePos;
}

/**
 * Рисует перемещение локальным CSS translate и фиксирует раскладку только после отпускания.
 * @param position - Сохранённое положение карточки.
 * @param scale - Масштаб камеры.
 * @param onMove - Фиксация окончательного положения.
 * @param onSelect - Выбор карточки кликом без перемещения.
 * @param minimum - Нижняя граница координат доступной области карточек.
 * @returns Обработчики жеста для карточки холста.
 */
export function useCanvasNodeDrag(position: NodePos, scale: number,
  onMove: (pos: NodePos, persist: boolean) => void, onSelect: () => void, minimum: NodePos = { left: 0, top: 0 }) {
  const drag = useRef<NodeDrag | null>(null);
  /** Возвращает положение в координатах холста с учётом масштаба начала жеста. */
  const nextPosition = (event: PointerEvent<HTMLElement>, current: NodeDrag): NodePos => ({
    left: Math.max(current.minimum.left, current.position.left + (event.clientX - current.x) / current.scale),
    top: Math.max(current.minimum.top, current.position.top + (event.clientY - current.y) / current.scale),
  });
  return {
    /** Начинает захваченный жест только основной кнопкой указателя. */
    onPointerDown(event: PointerEvent<HTMLElement>) {
      if (event.button !== 0) return;
      event.stopPropagation();
      drag.current = { x: event.clientX, y: event.clientY, position, scale, minimum, moved: false };
      event.currentTarget.setPointerCapture(event.pointerId);
    },
    /** Обновляет только перемещаемый элемент без измерений DOM или setState. */
    onPointerMove(event: PointerEvent<HTMLElement>) {
      const current = drag.current;
      if (!current) return;
      const next = nextPosition(event, current);
      if (Math.abs(event.clientX - current.x) / current.scale > 4 || Math.abs(event.clientY - current.y) / current.scale > 4) current.moved = true;
      if (current.moved) event.currentTarget.style.translate = `${next.left - current.position.left}px ${next.top - current.position.top}px`;
    },
    /** Фиксирует конечное положение единственным обновлением общей раскладки. */
    onPointerUp(event: PointerEvent<HTMLElement>) {
      const current = drag.current;
      drag.current = null;
      try { event.currentTarget.releasePointerCapture(event.pointerId); } catch { /* Захват мог снять браузер. */ }
      event.currentTarget.style.translate = '';
      if (!current) return;
      if (!current.moved) { onSelect(); return; }
      const next = nextPosition(event, current);
      event.currentTarget.style.left = `${next.left}px`;
      event.currentTarget.style.top = `${next.top}px`;
      onMove(next, true);
    },
    /** Отменяет локальное перемещение без сохранения незавершённого жеста. */
    onPointerCancel(event: PointerEvent<HTMLElement>) {
      drag.current = null;
      event.currentTarget.style.translate = '';
    },
  };
}
