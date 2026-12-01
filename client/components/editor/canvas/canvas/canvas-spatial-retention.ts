/** @fileoverview Ограниченное сохранение уже открытых карточек при коротком возвратном движении камеры. */
import { canvasViewportDetailIds } from './canvas-spatial-bounds';
import type { CanvasSpatialCamera, CanvasSpatialNode, CanvasSpatialSize } from './canvas-spatial-types';

/** Мягкий общий предел подробных карточек; обязательные видимые узлы не ограничиваются. */
export const CANVAS_WARM_DETAIL_LIMIT = 32;

/**
 * Сохраняет ближайшие ранее открытые карточки в двух экранных областях от границ экрана.
 * @param nodes - Геометрия актуального листа без содержимого карточек.
 * @param sizes - Настоящие измерения карточек.
 * @param camera - Актуальная экранная камера.
 * @param previous - Предыдущий набор подробных карточек; при первом кадре отсутствует.
 * @returns Все обязательные карточки и ограниченный набор дополнительных тёплых карточек.
 */
export function canvasRetainedDetailIds(nodes: readonly CanvasSpatialNode[], sizes: ReadonlyMap<string, CanvasSpatialSize>, camera: CanvasSpatialCamera, previous: ReadonlySet<string> | null): ReadonlySet<string> {
  const mandatory = canvasViewportDetailIds(nodes, sizes, camera);
  if (!previous?.size || camera.zoom <= 0 || camera.width <= 0 || camera.height <= 0) return mandatory;
  const scale = camera.zoom / 100;
  const candidates: { /** Идентификатор карточки. */ id: string; /** Расстояние от центра экрана. */ distance: number }[] = [];
  for (const node of nodes) {
    if (!previous.has(node.id) || mandatory.has(node.id)) continue;
    const size = sizes.get(node.id);
    const width = (size && size.width > 0 ? size.width : 640) * scale;
    const height = (size && size.height > 0 ? size.height : 1024) * scale;
    const x = node.position.x * scale + camera.pan.x;
    const y = node.position.y * scale + camera.pan.y;
    if (x > camera.width * 3 || x + width < -camera.width * 2
      || y > camera.height * 3 || y + height < -camera.height * 2) continue;
    candidates.push({ id: node.id, distance: Math.hypot(x + width / 2 - camera.width / 2, y + height / 2 - camera.height / 2) });
  }
  candidates.sort((a, b) => a.distance - b.distance || a.id.localeCompare(b.id));
  const result = new Set(mandatory);
  for (const candidate of candidates.slice(0, Math.max(0, CANVAS_WARM_DETAIL_LIMIT - mandatory.size))) result.add(candidate.id);
  return result;
}
