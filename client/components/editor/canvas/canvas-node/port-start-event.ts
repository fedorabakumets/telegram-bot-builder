/** @fileoverview Единые типы начала соединения мышью и касанием без подмены типов событий. */
import type { MouseEvent, TouchEvent as ReactTouchEvent } from 'react';
import type { PortType } from './port-colors';

/** Поддерживаемые события мыши и касания, включая непассивный нативный обработчик. */
export type PortStartEvent = MouseEvent | ReactTouchEvent | TouchEvent;

/** Обработчик порта сохраняет прежний API и принимает реальное событие устройства. */
export type PortStartHandler = (
  event: PortStartEvent,
  portType: PortType,
  buttonId?: string,
  portCenter?: { /** Экранная координата центра по горизонтали. */ x: number; /** Экранная координата центра по вертикали. */ y: number },
) => void;
