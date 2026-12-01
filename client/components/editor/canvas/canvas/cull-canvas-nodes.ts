/**
 * @fileoverview Куллинг карточек холста: вне экрана не попадают в текстуру зума
 */
import { getCanvasCullState, type TrackedCullElement } from './cull-canvas-state';

/** Атрибут скрытия. React его не ставит, повторный style не сбрасывает куллинг */
export const CANVAS_CULLED_ATTR = 'data-canvas-culled';

/** Размер узла в координатах холста */
export interface CullNodeSize {
  /** Ширина */
  width: number;
  /** Высота */
  height: number;
}

/**
 * Меняет скрытие только если видимость реально сменилась.
 * @param entry - Запись карты
 * @param hide - Скрыть элемент
 */
function applyCull(entry: TrackedCullElement, hide: boolean): void {
  if (entry.culled === hide) return;
  entry.culled = hide;
  if (hide) entry.el.setAttribute(CANVAS_CULLED_ATTR, '');
  else entry.el.removeAttribute(CANVAS_CULLED_ATTR);
}

/**
 * Прячет узлы вне экрана с запасом в один экран.
 * Нет размера — не скрываем. Выделенные и узел под курсором остаются.
 * @param root - Корень холста редактора
 * @param pan - Смещение камеры, px экрана
 * @param zoom - Масштаб в процентах
 * @param sizes - Последние ненулевые размеры узлов
 * @param keepIds - Идентификаторы, которые нельзя скрывать
 * @param signature - Отпечаток набора узлов, чтобы не сканировать DOM каждый кадр
 * @param viewport - Размер видимой области, прочитанный до DOM-записей текущего кадра.
 */
export function cullCanvasNodes(
  root: HTMLElement,
  pan: { x: number; y: number },
  zoom: number,
  sizes: Map<string, CullNodeSize>,
  keepIds: ReadonlySet<string>,
  signature: string,
  viewport?: { /** Ширина видимой области. */ width: number; /** Высота видимой области. */ height: number },
): void {
  const content = root.querySelector<HTMLElement>('[data-canvas-content]');
  if (!content) return;
  const { nodes, portals, hovered: retainedHover } = getCanvasCullState(content, signature, CANVAS_CULLED_ATTR);
  /** Старый hover не удерживает удалённую карточку после начала перемещения камеры. */
  const hovered = content.hasAttribute('data-viewport-gesture') ? null : retainedHover;
  const scale = zoom / 100;
  if (scale <= 0) return;
  const viewW = (viewport?.width ?? root.clientWidth) / scale;
  const viewH = (viewport?.height ?? root.clientHeight) / scale;
  const originX = -pan.x / scale;
  const originY = -pan.y / scale;
  const minX = originX - viewW;
  const minY = originY - viewH;
  const maxX = originX + viewW * 2;
  const maxY = originY + viewH * 2;

  /** Все layout-чтения выполняются до display:none, чтобы не чередовать измерения и скрытие порталов. */
  for (const entry of portals) {
    if ((entry.w < 1 || entry.h < 1) && !entry.culled) {
      entry.w = entry.el.offsetWidth;
      entry.h = entry.el.offsetHeight;
    }
  }

  nodes.forEach((entry, id) => {
    if (keepIds.has(id) || entry.el === hovered) {
      applyCull(entry, false);
      return;
    }
    const size = sizes.get(id);
    if (!size || size.width < 1 || size.height < 1) {
      applyCull(entry, false);
      return;
    }
    const x = parseFloat(entry.el.style.left) || 0;
    const y = parseFloat(entry.el.style.top) || 0;
    const outside = x + size.width < minX || x > maxX || y + size.height < minY || y > maxY;
    applyCull(entry, outside);
  });

  for (const entry of portals) {
    if (entry.el === hovered) {
      applyCull(entry, false);
      continue;
    }
    if (entry.w < 1 || entry.h < 1) continue;
    const x = parseFloat(entry.el.style.left) || 0;
    const y = parseFloat(entry.el.style.top) || 0;
    const outside = x + entry.w < minX || x > maxX || y + entry.h < minY || y > maxY;
    applyCull(entry, outside);
  }
}
