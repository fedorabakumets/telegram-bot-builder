/**
 * @fileoverview Фокус камеры: нода у левого края правого overlay (Railway)
 * @module bot/canvas/use-focus-selected-bot
 */

import { useEffect, useRef, type RefObject } from 'react';
import type { NodePos } from './use-bot-node-layout';
import { useCanvasSize } from './use-canvas-size';

/** Фактическая ширина ноды BotServiceNode */
const NODE_W = 240;
/** Приблизительная высота ноды BotServiceNode */
const NODE_H = 96;

/** Опции фокуса на выбранном боте */
interface UseFocusSelectedBotOptions {
  /** Выбранный tokenId */
  selectedTokenId: number | null;
  /** Позиции нод */
  positions: Record<number, NodePos>;
  /** Ref viewport холста */
  canvasRef: RefObject<HTMLDivElement | null>;
  /** Текущий zoom % через ref */
  zoomRef: { current: number };
  /** Ref pan */
  panRef: { current: { x: number; y: number } };
  /** Установить pan */
  setPan: (pan: { x: number; y: number }) => void;
  /** Анимация transform */
  triggerTransformAnimation: () => void;
  /** Ширина правого overlay в px (0 если закрыт) */
  overlayPanelWidth?: number;
}

/**
 * Подводит выбранную ноду к шву холст/панель (слева от overlay)
 * @param options - Опции
 */
export function useFocusSelectedBot({
  selectedTokenId,
  positions,
  canvasRef,
  zoomRef,
  panRef,
  setPan,
  triggerTransformAnimation,
  overlayPanelWidth = 0,
}: UseFocusSelectedBotOptions) {
  const { width, height } = useCanvasSize(canvasRef);
  /** Изменение раскладки не должно возвращать камеру к выбранной карточке во время drag. */
  const positionsRef = useRef(positions);
  positionsRef.current = positions;
  const hasSelection = selectedTokenId !== null && !!positions[selectedTokenId];
  useEffect(() => {
    if (selectedTokenId == null || !hasSelection || width < 40 || height < 40) return;
    /** Согласует фокус с очередным кадром, не измеряя DOM внутри таймеров. */
    const frame = requestAnimationFrame(() => {
      const pos = positionsRef.current[selectedTokenId];
      if (!pos) return;

      const scale = zoomRef.current / 100;
      // Учитываем фактическую ширину overlay. Старый лимит в 55% занижал
      // широкую панель, поэтому выбранная нода частично оставалась под ней.
      const panel = Math.min(overlayPanelWidth, Math.max(0, width - 32));
      const visibleRight = width - panel;
      const gap = 24;
      const targetScreenX = Math.max(16, visibleRight - gap - NODE_W * scale);
      const targetScreenY = height / 2 - (NODE_H * scale) / 2;
      const newPan = {
        x: targetScreenX - pos.left * scale,
        y: targetScreenY - pos.top * scale,
      };
      triggerTransformAnimation();
      panRef.current = newPan;
      setPan(newPan);
    });
    return () => cancelAnimationFrame(frame);
  }, [
    selectedTokenId,
    hasSelection,
    width,
    height,
    zoomRef,
    panRef,
    setPan,
    triggerTransformAnimation,
    overlayPanelWidth,
  ]);
}
