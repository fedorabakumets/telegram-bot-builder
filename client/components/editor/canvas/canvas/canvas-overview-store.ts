/** @fileoverview Передача уровня детализации от кадров камеры без рендера каждого движения. */

/** Порог обзорных карточек в процентах масштаба. */
export const CANVAS_OVERVIEW_ZOOM = 15;
/** Число карточек, при котором начальный fit не должен монтировать все тяжёлые превью. */
export const CANVAS_OVERVIEW_BOOTSTRAP_NODES = 80;

/** Источник уровня детализации для одного экземпляра холста. */
export interface CanvasOverviewStore {
  /** Подписывает содержимое на смену уровня детализации. */
  subscribe: (listener: () => void) => () => void;
  /** Текущий обзорный уровень, прочитанный из кадра камеры. */
  getSnapshot: () => boolean;
  /** Камера ещё рисуется напрямую, а React хранит предыдущий масштаб. */
  isLive: () => boolean;
  /** Публикует реальный масштаб жеста, уведомляя только при пересечении порога. */
  publishFrame: (zoom: number) => void;
  /** Возвращает управление завершённому состоянию камеры React. */
  commitZoom: (zoom: number) => void;
}

/**
 * Определяет вид карточек без чтения DOM и размеров проекта.
 * @param zoom - Масштаб в процентах.
 * @returns Нужен ли облегчённый обзор.
 */
export function isCanvasOverviewZoom(zoom: number): boolean {
  return zoom > 0 && zoom < CANVAS_OVERVIEW_ZOOM;
}

/**
 * Создаёт изолированный канал для передачи масштаба от прямой отрисовки камеры.
 * @returns Стабильные методы подписки и обновления одного холста.
 */
export function createCanvasOverviewStore(): CanvasOverviewStore {
  let overview = false;
  let live = false;
  const listeners = new Set<() => void>();
  /** Меняет снимок только при пересечении границы детализации.
   * @param zoom - Текущий масштаб камеры.
   */
  const update = (zoom: number) => {
    const next = isCanvasOverviewZoom(zoom);
    if (overview === next) return;
    overview = next;
    listeners.forEach(listener => listener());
  };
  return {
    subscribe: listener => { listeners.add(listener); return () => { listeners.delete(listener); }; },
    getSnapshot: () => overview,
    isLive: () => live,
    publishFrame: zoom => { live = true; update(zoom); },
    commitZoom: zoom => { live = false; update(zoom); },
  };
}
