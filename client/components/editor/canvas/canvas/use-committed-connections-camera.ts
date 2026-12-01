/** @fileoverview Синхронизация программной камеры с SVG даже при неизменных мемоизированных связях. */
import { useLayoutEffect, type MutableRefObject, type RefObject } from 'react';
import { syncBoundedConnectionSvgs, type ConnectionViewportSize } from '../canvas-node/bounded-connections-viewport';

/** Завершённый снимок камеры и уже измеренное окно редактора. */
interface CommittedConnectionsCameraOptions {
  /** Корень видимой области редактора. */ canvasRef: RefObject<HTMLDivElement | null>;
  /** Смещение, уже записанное React в слой карточек. */ pan: { /** Координата X. */ x: number; /** Координата Y. */ y: number };
  /** Масштаб, уже записанный React. */ zoom: number;
  /** Размер окна из общего наблюдателя; новых измерений не требуется. */ viewportSizeRef: MutableRefObject<ConnectionViewportSize>;
  /** Живой жест сам обновляет SVG через прямую отрисовку. */ viewportLiveRef: MutableRefObject<boolean>;
  /** Завершение CSS-перехода сужает временный охват и возвращает внешние настройки анимации. */ animateTransform: boolean;
}

/**
 * Применяет Уместить, фокус и историю камеры независимо от обновлений props слоя связей.
 * @param options - Камера и общие refs активного холста.
 */
export function useCommittedConnectionsCamera({ canvasRef, pan, zoom, viewportSizeRef,
  viewportLiveRef, animateTransform }: CommittedConnectionsCameraOptions): void {
  useLayoutEffect(() => {
    const root = canvasRef.current;
    if (!root || viewportLiveRef.current) return;
    syncBoundedConnectionSvgs(root, pan, zoom, viewportSizeRef.current);
  }, [canvasRef, pan, zoom, viewportSizeRef, viewportLiveRef, animateTransform]);
}
