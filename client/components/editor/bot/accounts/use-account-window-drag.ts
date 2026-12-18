/** @fileoverview Перемещение окна аккаунта за свободную область заголовка. */
import { useRef, useState, type PointerEvent, type RefObject } from 'react';

/**
 * Перемещает окно внутри рабочей области без перехвата кнопок и полей.
 * @param element - Корневой элемент окна.
 * @param offset - Начальное смещение окна.
 * @returns Положение и обработчики указателя.
 */
export function useAccountWindowDrag(element: RefObject<HTMLDivElement>, offset: number) {
  const [position, setPosition] = useState({ right: 12 + offset, top: 12 + offset });
  const drag = useRef<{ /** Активный указатель. */ id: number; /** Координата мыши. */ x: number;
    /** Координата мыши. */ y: number; /** Исходный отступ справа. */ right: number; /** Исходный отступ сверху. */ top: number } | null>(null);
  /** Начинает движение окна за заголовок. @param event - Нажатие мыши или касание. */
  function start(event: PointerEvent<HTMLDivElement>) {
    const target = event.target as HTMLElement, node = element.current, parent = node?.parentElement;
    if (event.button !== 0 || !node || !parent || !target.closest('header')
      || target.closest('button,a,input,select,textarea')) return;
    const rect = node.getBoundingClientRect(), area = parent.getBoundingClientRect();
    drag.current = { id: event.pointerId, x: event.clientX, y: event.clientY,
      right: area.right - rect.right, top: rect.top - area.top };
    event.currentTarget.setPointerCapture(event.pointerId);
    event.preventDefault();
  }
  /** Следует за указателем в пределах холста. @param event - Новые координаты. */
  function move(event: PointerEvent<HTMLDivElement>) {
    const current = drag.current, node = element.current, parent = node?.parentElement;
    if (!current || current.id !== event.pointerId || !node || !parent) return;
    setPosition({ right: Math.max(0, Math.min(parent.clientWidth - node.offsetWidth, current.right + current.x - event.clientX)),
      top: Math.max(0, Math.min(parent.clientHeight - node.offsetHeight, current.top + event.clientY - current.y)) });
  }
  /** Заканчивает движение при отпускании или потере указателя. */
  function stop() { drag.current = null; }
  return { position, start, move, stop };
}
