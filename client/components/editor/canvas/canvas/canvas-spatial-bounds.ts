/** @fileoverview Пространственный отбор подробных карточек с экранным запасом вокруг холста. */
import type { CanvasSpatialCamera, CanvasSpatialNode, CanvasSpatialSize } from './canvas-spatial-types';

/** Запас в экранных пикселях предотвращает позднее появление карточек у края при движении камеры. */
export const CANVAS_DETAIL_OVERSCAN = 256;
/** Консервативная ширина ещё не измеренной карточки нужна только для отбора, а не для геометрии связей. */
const UNKNOWN_VISIBILITY_WIDTH = 640;
/** Запас высоты не пропускает высокое сообщение или клавиатуру, начинающиеся над видимой областью. */
const UNKNOWN_VISIBILITY_HEIGHT = 1024;

/**
 * Выбирает только геометрически близкие карточки без чтения тяжёлого содержимого узлов.
 * @param nodes - Координаты текущего листа.
 * @param sizes - Реальные размеры, если карточки уже измерялись.
 * @param camera - Актуальная камера и размеры видимой области.
 * @returns Идентификаторы подробных карточек; выделение добавляется отдельно при рендере.
 */
export function canvasViewportDetailIds(nodes: readonly CanvasSpatialNode[], sizes: ReadonlyMap<string, CanvasSpatialSize>, camera: CanvasSpatialCamera): ReadonlySet<string> {
  const result = new Set<string>();
  const scale = camera.zoom / 100;
  if (!Number.isFinite(scale) || scale <= 0 || camera.width <= 0 || camera.height <= 0) return result;
  /** При отдалении небольшой экранный запас не открывает далеко расположенные карточки. */
  const overscan = camera.zoom < 15 ? 64 : CANVAS_DETAIL_OVERSCAN;
  const left = (-camera.pan.x - overscan) / scale;
  const right = (camera.width - camera.pan.x + overscan) / scale;
  const top = (-camera.pan.y - overscan) / scale;
  const bottom = (camera.height - camera.pan.y + overscan) / scale;
  for (const node of nodes) {
    const measured = sizes.get(node.id);
    const width = measured && measured.width > 0 ? measured.width : UNKNOWN_VISIBILITY_WIDTH;
    const height = measured && measured.height > 0 ? measured.height : UNKNOWN_VISIBILITY_HEIGHT;
    if (node.position.x <= right && node.position.x + width >= left
      && node.position.y <= bottom && node.position.y + height >= top) result.add(node.id);
  }
  return result;
}
