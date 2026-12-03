/** @fileoverview Видимая рабочая область для новых карточек с учётом камеры и открытой палитры. */
import { readConnectionCamera } from '../canvas/canvas-node/bounded-connections-viewport';
import { getCanvasViewportMetrics, screenPointToCanvasPoint } from '../canvas/canvas/utils/canvas-coordinate-utils';
import { DEFAULT_NODE_SIZE } from '../canvas/canvas/canvas-overview-geometry';
import type { PlacementRect } from './canvas-placement';

/**
 * Находит свободную часть экрана, если плавающая панель элементов перекрывает холст.
 * @param view - Границы видимого холста.
 * @param panel - Границы панели.
 * @returns Самый большой свободный прямоугольник.
 */
function excludePanel(view: PlacementRect, panel: DOMRect): PlacementRect {
  if (panel.width <= 0 || panel.height <= 0 || panel.right <= view.left || panel.left >= view.right
      || panel.bottom <= view.top || panel.top >= view.bottom) return view;
  const areas = [
    { ...view, left: panel.right }, { ...view, right: panel.left },
    { ...view, top: panel.bottom }, { ...view, bottom: panel.top },
  ];
  const area = (rect: PlacementRect) => Math.max(0, rect.right - rect.left) * Math.max(0, rect.bottom - rect.top);
  const [best] = areas.sort((a, b) => area(b) - area(a));
  return area(best) > 0 ? best : view;
}

/**
 * Читает текущую камеру только при добавлении из палитры.
 * @param root - Корень текущего холста, если он уже известен вызывающему.
 * @returns Доступная область в мировых координатах.
 */
export function collectionPlacementViewport(root?: HTMLElement | null): PlacementRect {
  root ??= Array.from(document.querySelectorAll<HTMLElement>('[data-canvas-drop-zone]')).find(el => el.clientWidth && el.clientHeight);
  const scroll = root?.parentElement;
  const metrics = getCanvasViewportMetrics(scroll);
  if (!root || !scroll || !metrics) return { left: 0, top: 0, right: 960, bottom: 640 };
  const bounds = scroll.getBoundingClientRect();
  let visible: PlacementRect = { left: bounds.left, top: bounds.top, right: bounds.right, bottom: bounds.bottom };
  for (const panel of Array.from(document.querySelectorAll<HTMLElement>('[data-node-palette]'))) {
    visible = excludePanel(visible, panel.getBoundingClientRect());
  }
  const { pan, zoom } = readConnectionCamera(root);
  const top = screenPointToCanvasPoint(visible.left, visible.top, metrics, pan, zoom);
  const bottom = screenPointToCanvasPoint(visible.right, visible.bottom, metrics, pan, zoom);
  return { left: top.x, top: top.y, right: bottom.x, bottom: bottom.y };
}

/**
 * Возвращает минимальный сдвиг камеры, показывающий новую карточку при заполненном экране.
 * @param position - Положение добавленного узла.
 * @param view - Видимая область в координатах холста.
 * @returns Сдвиг камеры в мировых координатах.
 */
export function revealPlacementDelta(position: {x: number; y: number}, view: PlacementRect) {
  const { width, height } = DEFAULT_NODE_SIZE;
  const left = Math.min(Math.max(position.x, view.left), Math.max(view.left, view.right - width));
  const top = Math.min(Math.max(position.y, view.top), Math.max(view.top, view.bottom - height));
  return { x: left - position.x, y: top - position.y };
}
