/** @fileoverview Облегчение удалённых карточек до первого тяжёлого монтирования и при живом движении камеры. */
import { useLayoutEffect, useMemo, useSyncExternalStore } from 'react';
import { canvasViewportDetailIds } from './canvas-spatial-bounds';
import { createCanvasSpatialStore } from './canvas-spatial-store';
import type { CanvasSpatialCamera, CanvasSpatialNode, CanvasSpatialSize, CanvasSpatialStore } from './canvas-spatial-types';

/** Неизменяемый канал для изолированных содержимых холста без публикации живой камеры. */
const INACTIVE_SPATIAL_STORE = createCanvasSpatialStore();

/**
 * Не монтирует подробности удалённых карточек даже до первого layout-effect родителя.
 * @param store - Пространственный канал данного холста.
 * @param nodes - Актуальные координаты узлов.
 * @param sizes - Измеренные размеры без записи приблизительных значений.
 * @param pan - Завершённое смещение React.
 * @param zoom - Завершённый масштаб React.
 * @returns Набор карточек, которым нужны подробности; активные карточки сохраняют детали отдельно.
 */
export function useCanvasSpatialDetails(store: CanvasSpatialStore | undefined, nodes: readonly CanvasSpatialNode[], sizes: ReadonlyMap<string, CanvasSpatialSize>, pan: CanvasSpatialCamera['pan'], zoom: number): ReadonlySet<string> {
  const current = store ?? INACTIVE_SPATIAL_STORE;
  const snapshot = useSyncExternalStore(current.subscribe, current.getSnapshot, current.getSnapshot);
  /** Первая отрисовка уже пространственно отобрана, затем подключается канал живой камеры. */
  useLayoutEffect(() => {
    store?.setGeometry(nodes, sizes);
  }, [store, nodes, sizes]);
  const camera = current.getCamera();
  const usePublished = !!store && current.isGeometryCurrent(nodes, sizes) && snapshot !== null
    && (current.isLive() || (camera.zoom === zoom && camera.pan.x === pan.x && camera.pan.y === pan.y));
  return useMemo(() => usePublished ? snapshot! : canvasViewportDetailIds(nodes, sizes, {
    pan: store && current.isLive() ? camera.pan : pan,
    zoom: store && current.isLive() ? camera.zoom : zoom,
    width: camera.width, height: camera.height,
  }), [usePublished, snapshot, nodes, sizes, store, current, camera, pan, zoom]);
}
