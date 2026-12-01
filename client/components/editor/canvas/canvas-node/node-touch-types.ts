/** @fileoverview Типы сессии сенсорного перемещения узла редактора. */
import type { RefObject } from 'react';
import type { Node } from '@/types/bot';

/** Контекст узла, читаемый обработчиками без устаревших React-замыканий. */
export interface NodeTouchOptions {
  /** Элемент содержимого узла. */ nodeRef: RefObject<HTMLDivElement | null>;
  /** Точная исходная позиция узла. */ position: Node['position'];
  /** Проект и идентификатор узла для изоляции жеста. */ scopeKey: string;
  /** Актуальный масштаб камеры. */ zoomRef?: RefObject<number>;
  /** Актуальное смещение камеры. */ panRef?: RefObject<Node['position']>;
  /** Локальный предпросмотр координат. */ onMove?: (position: Node['position']) => void;
  /** Подготовка истории перед первым перемещением. */ onMoveStart?: () => void;
  /** Фиксация окончательного положения. */ onMoveEnd?: () => void;
  /** Отмена локального черновика. */ onMoveCancel?: () => void;
  /** Выбор узла коротким касанием. */ onClick?: () => void;
  /** Визуальный флаг текущего узла. */ setDragging: (dragging: boolean) => void;
  /** Глобальное состояние перемещения узла. */ setIsNodeBeingDragged?: (dragging: boolean) => void;
}
/** Одна сессия принадлежит одному пальцу до завершения либо отмены. */
export interface NodeTouchSession {
  /** Идентификатор исходного пальца. */ id: number;
  /** Область начала жеста. */ scopeKey: string;
  /** Время начала короткого касания. */ startedAt: number;
  /** Начальная экранная точка пальца. */ screen: Node['position'];
  /** Положение viewport, измеренное до записи стилей. */ rect?: DOMRect;
  /** Исходное положение узла, включая дробную часть. */ original: Node['position'];
  /** Смещение захвата относительно начала узла. */ offset: Node['position'];
  /** Превышен ли порог начала drag. */ dragging: boolean;
}

/**
 * Оставляет встроенным элементам их собственные клики и жесты.
 * @param target - Исходная цель события.
 * @returns Принадлежит ли событие интерактивному элементу либо порту.
 */
export function isNodeTouchTargetIgnored(target: EventTarget | null): boolean {
  return target instanceof Element && !!target.closest(
    'button,a,input,textarea,select,[contenteditable="true"],[role="button"],[data-port-type],[data-canvas-controls],[data-canvas-portal],audio,video',
  );
}
