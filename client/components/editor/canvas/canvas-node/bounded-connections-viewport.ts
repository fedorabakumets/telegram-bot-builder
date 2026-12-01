/** @fileoverview Синхронизация ограниченных SVG-слоёв с камерой без перерендера графа и чтения getBBox. */
import { boundsIntersectViewport, type ConnectionBounds } from './connection-viewport-geometry';
import { setCanvasViewportInteraction } from '../canvas/canvas-viewport-interaction';
import { clipConnectionEdge } from './clip-connection-edge';

/** Размер окна, уже измеренный общим наблюдателем холста. */
export interface ConnectionViewportSize {
  /** Ширина в экранных пикселях. */ width: number;
  /** Высота в экранных пикселях. */ height: number;
}

/** Разобранные границы одного неизменившегося элемента связи. */
interface CachedBounds {
  /** Исходное значение атрибута. */ raw: string | null;
  /** Разобранная оболочка кривой. */ bounds?: ConnectionBounds;
  /** Применено ли скрытие. */ hidden: boolean;
}
/** Кэш не удерживает удалённые связи и закрытые холсты. */
const boundsCache = new WeakMap<SVGElement, CachedBounds>();

/** Не инвалидирует SVG-раскладку повторной записью неизменившегося размера или viewBox.
 * @param element - Обновляемый элемент SVG.
 * @param name - Атрибут геометрии.
 * @param value - Новое строковое значение.
 */
function setAttribute(element: SVGElement, name: string, value: string): void {
  if (element.getAttribute(name) !== value) element.setAttribute(name, value);
}

/**
 * Читает заданную камерой CSS-трансформацию без принудительного вычисления стилей.
 * @param root - Видимая область редактора.
 * @returns Текущие смещение и масштаб.
 */
export function readConnectionCamera(root: HTMLElement) {
  const transform = root.querySelector<HTMLElement>('[data-canvas-content]')?.style.transform ?? '';
  const translate = /translate(?:3d)?\(\s*([-\d.e+]+)px\s*,\s*([-\d.e+]+)px/i.exec(transform);
  const scale = /scale\(\s*([-\d.e+]+)\s*\)/i.exec(transform);
  return { pan: { x: Number(translate?.[1] ?? 0), y: Number(translate?.[2] ?? 0) }, zoom: Number(scale?.[1] ?? 1) * 100 };
}

/**
 * Ограничивает растеризацию SVG размерами окна и переносит лишь внутренние мировые координаты.
 * @param root - Видимая область редактора с уже отрисованной камерой.
 * @param pan - Смещение в экранных пикселях.
 * @param zoom - Масштаб в процентах.
 * @param size - Размер из общего кэша; при отсутствии читается один раз для всех слоёв.
 */
export function syncBoundedConnectionSvgs(root: HTMLElement, pan: { x: number; y: number }, zoom: number,
  size?: ConnectionViewportSize): void {
  const width = size?.width ?? root.clientWidth;
  const height = size?.height ?? root.clientHeight;
  if (width <= 0 || height <= 0 || zoom <= 0) return;
  const content = root.querySelector<HTMLElement>('[data-canvas-content]');
  /** Отдельный слой линий остаётся под карточками, а черновик соединения — над ними. */
  if (content && content.style.zIndex !== '10') content.style.zIndex = '10';
  /** На больших графах мгновенная программная камера не возвращает длинный пунктир ради CSS-перехода. */
  if (content?.classList.contains('transition-transform')
    && root.querySelectorAll('[data-canvas-edge-path]').length >= 80) content.style.transition = 'none';
  const animate = content?.style.transition !== 'none' && content?.classList.contains('transition-transform');
  const transition = animate ? 'transform 200ms cubic-bezier(0, 0, 0.2, 1)' : 'none';
  root.querySelectorAll<SVGSVGElement>('[data-canvas-bounded-svg]').forEach(svg => {
    setAttribute(svg, 'width', String(width)); setAttribute(svg, 'height', String(height));
    setAttribute(svg, 'viewBox', `0 0 ${width} ${height}`);
    if (svg.style.width !== `${width}px`) svg.style.width = `${width}px`;
    if (svg.style.height !== `${height}px`) svg.style.height = `${height}px`;
    const world = svg.querySelector<SVGGElement>('[data-canvas-edge-world]');
    if (!world) return;
    world.style.transition = transition;
    world.style.transform = `translate(${pan.x}px, ${pan.y}px) scale(${zoom / 100})`;
    world.style.transformOrigin = '0 0';
    /** Фильтр длинной активной линии тоже ограничен окном, а не её мировым bbox в десятки тысяч единиц. */
    const scale = zoom / 100;
    const viewport = { minX: (-pan.x - 64) / scale, minY: (-pan.y - 64) / scale,
      maxX: (width - pan.x + 64) / scale, maxY: (height - pan.y + 64) / scale };
    world.querySelectorAll<SVGFilterElement>('[data-canvas-edge-filter]').forEach(filter => {
      setAttribute(filter, 'x', String((-pan.x - 32) / scale));
      setAttribute(filter, 'y', String((-pan.y - 32) / scale));
      setAttribute(filter, 'width', String((width + 64) / scale));
      setAttribute(filter, 'height', String((height + 64) / scale));
    });
    world.querySelectorAll<SVGElement>('[data-canvas-edge-bounds]').forEach(edge => {
      const raw = edge.getAttribute('data-canvas-edge-bounds');
      let cached = boundsCache.get(edge);
      if (!cached || cached.raw !== raw) {
        const values = raw?.split(' ').map(Number);
        const bounds = values?.length === 4 && values.every(Number.isFinite)
          ? { minX: values[0], minY: values[1], maxX: values[2], maxY: values[3] } : undefined;
        cached = { raw, bounds, hidden: edge.style.display === 'none' };
        boundsCache.set(edge, cached);
      }
      const outside = !boundsIntersectViewport(cached.bounds, pan, zoom, width, height);
      /** Растеризатор получает только реальные видимые подучастки, а не десятки тысяч невидимых штрихов. */
      const hidden = outside || clipConnectionEdge(edge, viewport);
      if (hidden === cached.hidden) return;
      cached.hidden = hidden;
      edge.style.display = hidden ? 'none' : '';
    });
  });
  setCanvasViewportInteraction(root, root.hasAttribute('data-viewport-gesture'));
}
