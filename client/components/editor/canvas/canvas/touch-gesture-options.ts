/** @fileoverview Контракт сенсорной камеры с синхронными refs вместо React-состояния каждого движения. */
import type { RefObject } from 'react';
import type { TouchCameraView } from './touch-camera-geometry';

/** Параметры обработки touch-жестов общего холста. */
export interface UseTouchGesturesProps extends TouchCameraView {
  /** Элемент, ограничивающий область жестов камеры. */
  canvasRef: RefObject<HTMLDivElement | null>;
  /** Синхронное смещение камеры во время жеста. */
  panRef?: { /** Текущее значение. */ current: TouchCameraView['pan'] };
  /** Синхронный масштаб камеры во время жеста. */
  zoomRef?: { /** Текущее значение. */ current: number };
  /** Отключает переходы перед интерактивным кадром. */
  onInteract?: () => void;
  /** Планирует один кадр отрисовки камеры. */
  scheduleFlush?: (pan: TouchCameraView['pan'], zoom: number) => void;
  /** Обновляет смещение при отсутствии прямой отрисовки. */
  setPan: (pan: TouchCameraView['pan']) => void;
  /** Обновляет масштаб при отсутствии прямой отрисовки. */
  setZoom: (zoom: number) => void;
  /** Запрещает одному пальцу начинать pan одновременно с переносом ноды. */
  isNodeBeingDragged?: boolean;
  /** Дополнительная проверка свободного фона для одного пальца. */
  isEmptyTarget?: (target: HTMLElement) => boolean;
  /** Общий с кнопками и колёсиком минимальный масштаб. */
  minZoom?: number;
  /** Общий с кнопками и колёсиком максимальный масштаб. */
  maxZoom?: number;
}
