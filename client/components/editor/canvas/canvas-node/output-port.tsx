/**
 * @fileoverview Компонент порта выхода соединения на узле холста
 *
 * Отображается как кружок на правом краю узла.
 * Появляется при наведении на узел (через CSS-класс group-hover родителя).
 * От порта пользователь начинает тянуть соединение к другому узлу.
 *
 * @module output-port
 */

import React, { useLayoutEffect, useRef } from 'react';
import { PORT_COLORS, PortType } from './port-colors';
import type { PortStartHandler } from './port-start-event';
import { usePortTouchStart } from './use-port-touch-start';
import { observePortLayout } from './observe-port-layout';
import { readOutputPortLayout } from './read-output-port-layout';

/**
 * Пропсы компонента OutputPort
 */
interface OutputPortProps {
  /** Тип порта: "trigger-next", "auto-transition", "button-goto", "keyboard-link" */
  portType: PortType;
  /** ID кнопки — только для portType="button-goto" */
  buttonId?: string;
  /** Ключ измерения отдельного выхода, который сохраняет обычный тип перехода. */
  layoutId?: string;
  /** Понятное название выхода в подсказке. */
  label?: string;
  /** Цвет специального выхода, совпадающий с цветом его линии. */
  visualColor?: string;
  /** Вертикальное смещение порта внутри узла */
  topOffset?: number;
  /**
   * Обработчик начала перетаскивания соединения от порта.
   * portCenter — экранные координаты центра кружка-порта.
   */
  onPortMouseDown?: PortStartHandler;
  /** Принудительно показывать порт (например во время drag) */
  isActive?: boolean;
  /**
   * Колбэк, вызываемый после монтирования порта.
   * Передаёт buttonId и позицию центра порта относительно wrapper-div узла.
   * Используется для точного позиционирования линий соединений button-goto.
   */
  onMount?: (buttonId: string, offset: { x: number; y: number }) => void;
  /**
   * Ключ для принудительного пересчёта позиции порта.
   * Меняется когда структура родительского узла изменилась (например добавлена ветка).
   */
  layoutKey?: string | number | object;
}

/**
 * Компонент порта выхода соединения
 *
 * Рендерит кружок 16×16px, абсолютно позиционированный
 * на правом краю родительского узла. Скрыт по умолчанию,
 * появляется при hover узла через `group-hover:opacity-100`.
 *
 * Если передан `onMount` и `buttonId`, после монтирования вычисляет
 * Y-смещение центра порта относительно wrapper-div узла ([data-canvas-node])
 * и вызывает колбэк — это позволяет точно позиционировать линии соединений.
 *
 * @param props - Пропсы компонента
 * @returns JSX-элемент порта
 */
export function OutputPort({ portType, buttonId, layoutId = buttonId, label, visualColor, topOffset, onPortMouseDown, onMount, layoutKey }: OutputPortProps) {
  const color = visualColor ?? PORT_COLORS[portType];
  const portRef = useRef<HTMLDivElement>(null);
  usePortTouchStart(portRef, portType, buttonId, onPortMouseDown);

  /**
   * После монтирования вычисляем позицию центра порта относительно wrapper-div узла.
   * Используем offsetLeft/offsetTop — не зависят от CSS transform (zoom/pan).
   */
  useLayoutEffect(() => {
    if (!onMount || !layoutId || !portRef.current) return;

    const portEl = portRef.current;

    const nodeInnerEl = portEl.closest<HTMLElement>('[data-canvas-node]');
    if (!nodeInnerEl) return;

    let previous: { x: number; y: number } | undefined;
    /** Читает layout без преобразований камеры и пропускает неизменившиеся координаты. */
    const measure = () => {
      /** Тёплый preview может быть скрыт, пока внешняя overview-карточка остаётся измеряемой. */
      if (portEl.offsetWidth < 1 || portEl.offsetHeight < 1) return;
      /** Границы offsetParent и translateY порта учитываются до кеширования, без экранных DOMRect. */
      const { x: xOffset, y: yOffset } = readOutputPortLayout(portEl, nodeInnerEl);

      if (previous?.x === xOffset && previous.y === yOffset) return;
      previous = { x: xOffset, y: yOffset };
      const offset = previous;
      return () => onMount(layoutId, offset);
    };
    measure()?.();
    return observePortLayout(nodeInnerEl, measure, portEl);
  }, [layoutId, onMount, layoutKey]);

  const handleMouseDown = (e: React.MouseEvent) => {
    e.stopPropagation();
    e.preventDefault();
    const rect = (e.currentTarget as HTMLElement).getBoundingClientRect();
    const portCenter = { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
    onPortMouseDown?.(e, portType, buttonId, portCenter);
  };

  return (
    <div
      ref={portRef}
      data-port-type={portType}
      data-button-id={buttonId}
      onMouseDown={handleMouseDown}
      className={`transition-all duration-150 cursor-crosshair z-20 hover:scale-125 opacity-100`}
      style={{
        position: 'absolute',
        touchAction: 'none',
        right: -8,
        top: topOffset !== undefined ? `${topOffset}px` : '50%',
        transform: 'translateY(-50%)',
        width: 16,
        height: 16,
        borderRadius: '50%',
        backgroundColor: color,
        border: '2px solid white',
        boxShadow: `0 0 0 1px ${color}`,
      }}
      title={label ?? (portType === 'keyboard-link'
        ? 'Привязка клавиатуры к отдельному сообщению'
        : `Соединение: ${portType}`)}
    />
  );
}
