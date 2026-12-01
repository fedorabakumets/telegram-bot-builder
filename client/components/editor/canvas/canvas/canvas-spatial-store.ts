/** @fileoverview Изолированный пространственный снимок камеры без React-обновлений каждого кадра. */
import { canvasRetainedDetailIds } from './canvas-spatial-retention';
import { canvasViewportDetailIds } from './canvas-spatial-bounds';
import { isCanvasOverviewZoom } from './canvas-overview-store';
import type { CanvasSpatialCamera, CanvasSpatialContext, CanvasSpatialNode, CanvasSpatialSize, CanvasSpatialStore } from './canvas-spatial-types';
export type { CanvasSpatialStore } from './canvas-spatial-types';

/**
 * Создаёт канал одного холста с безопасной оценкой области до первого измерения DOM.
 * @param initialViewport - Размер области для первого рендера; по умолчанию размер окна.
 * @returns Камера и стабильные уведомления только при изменении состава подробных карточек.
 */
export function createCanvasSpatialStore(initialViewport?: { /** Ширина области. */ width: number; /** Высота области. */ height: number }): CanvasSpatialStore {
  let camera: CanvasSpatialCamera = {
    pan: { x: 0, y: 0 }, zoom: 100,
    width: initialViewport?.width ?? (typeof window === 'undefined' ? 1024 : window.innerWidth),
    height: initialViewport?.height ?? (typeof window === 'undefined' ? 768 : window.innerHeight),
  };
  let nodes: readonly CanvasSpatialNode[] = [];
  let sizes: ReadonlyMap<string, CanvasSpatialSize> = new Map();
  let snapshot: ReadonlySet<string> | null = null;
  let visibleSnapshot: ReadonlySet<string> | null = null;
  let context: CanvasSpatialContext = { scopeKey: '', overview: false };
  let live = false;
  const listeners = new Set<() => void>();
  const visibleListeners = new Set<() => void>();
  /** Не уведомляет React, если все прежние карточки всё ещё в том же пространственном уровне. */
  const update = () => {
    /** Нижняя граница защищает кадр до публикации визуального обзора соседним каналом. */
    const overview = context.overview || isCanvasOverviewZoom(camera.zoom, false);
    const visible = overview ? new Set<string>() : canvasViewportDetailIds(nodes, sizes, camera);
    /** Видимость публикуется независимо от прогрева: pan не раскрывает весь накопленный кэш. */
    const visibleChanged = !visibleSnapshot || visibleSnapshot.size !== visible.size || [...visible].some(id => !visibleSnapshot!.has(id));
    const next = canvasRetainedDetailIds(nodes, sizes, camera, snapshot, overview);
    const retainedChanged = !snapshot || snapshot.size !== next.size || [...next].some(id => !snapshot!.has(id));
    /** Оба снимка присваиваются до уведомлений, исключая промежуточный несовместимый React-коммит. */
    if (visibleChanged) visibleSnapshot = visible;
    if (retainedChanged) snapshot = next;
    if (visibleChanged) visibleListeners.forEach(listener => listener());
    if (retainedChanged) listeners.forEach(listener => listener());
  };
  /** Обновляет числовую камеру, сохраняя прежний набор до реального пересечения границ.
   * @param pan - Смещение камеры.
   * @param zoom - Масштаб в процентах.
   * @param width - Ширина видимой области.
   * @param height - Высота видимой области.
   * @param isLive - Рисуется ли жест без React-коммита.
   */
  const publish = (pan: CanvasSpatialCamera['pan'], zoom: number, width: number, height: number, isLive: boolean) => {
    live = isLive;
    camera = { pan: { x: pan.x, y: pan.y }, zoom, width, height };
    update();
  };
  return {
    subscribe: listener => { listeners.add(listener); return () => { listeners.delete(listener); }; },
    getSnapshot: () => snapshot,
    subscribeVisible: listener => { visibleListeners.add(listener); return () => { visibleListeners.delete(listener); }; },
    getVisibleSnapshot: () => visibleSnapshot,
    getCamera: () => camera,
    isLive: () => live,
    isContextCurrent: next => context.scopeKey === next.scopeKey && context.overview === next.overview,
    isScopeCurrent: scopeKey => context.scopeKey === scopeKey,
    setGeometry: (nextNodes, nextSizes, nextContext = context) => {
      /** Новый лист не наследует прогрев; визуальный обзор сохраняет только уже открытое содержимое. */
      if (context.scopeKey !== nextContext.scopeKey) { snapshot = null; visibleSnapshot = null; }
      context = nextContext;
      nodes = nextNodes; sizes = nextSizes; update();
    },
    isGeometryCurrent: (currentNodes, currentSizes) => nodes === currentNodes && sizes === currentSizes,
    publishFrame: (pan, zoom, width, height) => publish(pan, zoom, width, height, true),
    commitCamera: (pan, zoom, width, height) => publish(pan, zoom, width, height, false),
  };
}
