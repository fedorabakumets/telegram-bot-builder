/** @fileoverview Выбор детализации по реальному кадру жеста либо завершённому масштабу камеры. */
import { useRef, useSyncExternalStore } from 'react';
import { createCanvasOverviewStore, isCanvasOverviewZoom, type CanvasOverviewStore } from './canvas-overview-store';

/** Пустой канал для изолированных содержимых холста без прямой отрисовки камеры. */
const INACTIVE_OVERVIEW_STORE = createCanvasOverviewStore();

/**
 * Обновляет обзор только при пересечении порога, сохраняя актуальность во время живого зума.
 * @param store - Канал именно этого холста.
 * @param zoom - Завершённый масштаб React.
 * @param initialOverview - Защита большого листа до первого приближённого fit.
 * @returns Нужны ли облегчённые карточки и линии.
 */
export function useCanvasOverview(store: CanvasOverviewStore | undefined, zoom: number, initialOverview = false): boolean {
  const current = store ?? INACTIVE_OVERVIEW_STORE;
  const overview = useSyncExternalStore(current.subscribe, current.getSnapshot, current.getSnapshot);
  /** Завершение жеста сохраняет тот же гистерезис, а независимые холсты не разделяют историю. */
  const previous = useRef<{ /** Источник текущего холста. */ store: CanvasOverviewStore; /** Последний уровень детализации. */ overview: boolean } | null>(null);
  const result = current.isLive() ? overview : isCanvasOverviewZoom(zoom,
    previous.current?.store === current ? previous.current.overview : undefined);
  previous.current = { store: current, overview: result };
  return initialOverview || result;
}
