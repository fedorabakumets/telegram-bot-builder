/** @fileoverview Облегчение удалённых карточек до первого тяжёлого монтирования и при живом движении камеры. */
import { useLayoutEffect, useMemo, useSyncExternalStore } from 'react';
import { canvasRetainedDetailIds } from './canvas-spatial-retention';
import { canvasViewportDetailIds } from './canvas-spatial-bounds';
import { isCanvasOverviewZoom } from './canvas-overview-store';
import { createCanvasSpatialStore } from './canvas-spatial-store';
import type { CanvasSpatialCamera, CanvasSpatialContext, CanvasSpatialNode, CanvasSpatialSize, CanvasSpatialStore } from './canvas-spatial-types';

/** Неизменяемый канал для изолированных содержимых холста без публикации живой камеры. */
const INACTIVE_SPATIAL_STORE = createCanvasSpatialStore();
/** Совместимый контекст изолированных содержимых без проекта и глобального обзора. */
const DEFAULT_CONTEXT: CanvasSpatialContext = { scopeKey: '', overview: false };
/** Неизменный пустой набор визуально подробных карточек глобального обзора. */
const EMPTY_VISIBLE_IDS: ReadonlySet<string> = new Set();

/**
 * Не монтирует подробности удалённых карточек даже до первого layout-effect родителя.
 * @param store - Пространственный канал данного холста.
 * @param nodes - Актуальные координаты узлов.
 * @param sizes - Измеренные размеры без записи приблизительных значений.
 * @param pan - Завершённое смещение React.
 * @param zoom - Завершённый масштаб React.
 * @param context - Область идентификаторов и фактический глобальный уровень детализации.
 * @returns Набор карточек, которым нужны подробности; активные карточки сохраняют детали отдельно.
 */
export function useCanvasSpatialDetails(store: CanvasSpatialStore | undefined, nodes: readonly CanvasSpatialNode[], sizes: ReadonlyMap<string, CanvasSpatialSize>, pan: CanvasSpatialCamera['pan'], zoom: number, context = DEFAULT_CONTEXT): ReadonlySet<string> {
  const current = store ?? INACTIVE_SPATIAL_STORE;
  const snapshot = useSyncExternalStore(current.subscribe, current.getSnapshot, current.getSnapshot);
  /** Первая отрисовка уже пространственно отобрана, затем подключается канал живой камеры. */
  useLayoutEffect(() => {
    store?.setGeometry(nodes, sizes, { scopeKey: context.scopeKey, overview: context.overview });
  }, [store, nodes, sizes, context.scopeKey, context.overview]);
  const camera = current.getCamera();
  const contextCurrent = current.isContextCurrent(context);
  const overview = context.overview || isCanvasOverviewZoom(store && current.isLive() ? camera.zoom : zoom, false);
  const usePublished = !!store && contextCurrent && current.isGeometryCurrent(nodes, sizes) && snapshot !== null
    && (current.isLive() || (camera.zoom === zoom && camera.pan.x === pan.x && camera.pan.y === pan.y));
  /** Новые измерения не должны временно размонтировать тёплые карточки до layout-публикации. */
  return useMemo(() => usePublished ? snapshot! : canvasRetainedDetailIds(nodes, sizes, {
    pan: store && current.isLive() ? camera.pan : pan,
    zoom: store && current.isLive() ? camera.zoom : zoom,
    width: camera.width, height: camera.height,
  }, store && current.isScopeCurrent(context.scopeKey) ? snapshot : null, overview),
  [usePublished, snapshot, nodes, sizes, store, current, camera, pan, zoom, context.scopeKey, overview]);
}

/**
 * Выбирает только визуально открытые карточки, независимо от сохранённого скрытого содержимого.
 * @param store - Пространственный канал холста.
 * @param nodes - Актуальные координаты карточек.
 * @param sizes - Настоящие размеры для пересечения с экранным запасом.
 * @param pan - Завершённое смещение камеры React.
 * @param zoom - Завершённый масштаб React.
 * @param context - Текущий лист и глобальный визуальный обзор.
 * @returns Свежие видимые ID со стабильной ссылкой между пересечениями границ.
 */
export function useCanvasSpatialVisibleDetails(store: CanvasSpatialStore | undefined, nodes: readonly CanvasSpatialNode[], sizes: ReadonlyMap<string, CanvasSpatialSize>, pan: CanvasSpatialCamera['pan'], zoom: number, context = DEFAULT_CONTEXT): ReadonlySet<string> {
  const current = store ?? INACTIVE_SPATIAL_STORE;
  const snapshot = useSyncExternalStore(current.subscribeVisible, current.getVisibleSnapshot, current.getVisibleSnapshot);
  const camera = current.getCamera();
  const overview = context.overview || isCanvasOverviewZoom(store && current.isLive() ? camera.zoom : zoom, false);
  const usePublished = !!store && current.isContextCurrent(context) && current.isGeometryCurrent(nodes, sizes) && snapshot !== null
    && (current.isLive() || (camera.zoom === zoom && camera.pan.x === pan.x && camera.pan.y === pan.y));
  return useMemo(() => overview ? EMPTY_VISIBLE_IDS : usePublished ? snapshot! : canvasViewportDetailIds(nodes, sizes, {
    pan: store && current.isLive() ? camera.pan : pan,
    zoom: store && current.isLive() ? camera.zoom : zoom,
    width: camera.width, height: camera.height,
  }), [overview, usePublished, snapshot, nodes, sizes, store, current, camera, pan, zoom]);
}
