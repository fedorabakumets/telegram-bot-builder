/** @fileoverview Передача уровня детализации от кадров камеры без рендера каждого движения. */

/** Порог обзорных карточек в процентах масштаба. */
export const CANVAS_OVERVIEW_ZOOM = 15;
/** Подробные карточки сворачиваются после уверенного отдаления за нижнюю границу. */
const OVERVIEW_ENTER_ZOOM = 14;
/** Обзорные карточки раскрываются после уверенного приближения за верхнюю границу. */
const OVERVIEW_EXIT_ZOOM = 16;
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
 * @param previous - Предыдущий уровень; без него используется исходный порог 15%.
 * @returns Нужен ли облегчённый обзор.
 */
export function isCanvasOverviewZoom(zoom: number, previous?: boolean): boolean {
  if (!Number.isFinite(zoom) || zoom <= 0) return false;
  const threshold = previous === undefined ? CANVAS_OVERVIEW_ZOOM : previous ? OVERVIEW_EXIT_ZOOM : OVERVIEW_ENTER_ZOOM;
  return zoom < threshold;
}

/**
 * Создаёт изолированный канал для передачи масштаба от прямой отрисовки камеры.
 * @returns Стабильные методы подписки и обновления одного холста.
 */
export function createCanvasOverviewStore(): CanvasOverviewStore {
  let overview = false;
  let previous: boolean | undefined;
  let live = false;
  const listeners = new Set<() => void>();
  /** Меняет снимок только при пересечении границы детализации.
   * @param zoom - Текущий масштаб камеры.
   */
  const update = (zoom: number) => {
    const next = isCanvasOverviewZoom(zoom, previous);
    previous = next;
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
