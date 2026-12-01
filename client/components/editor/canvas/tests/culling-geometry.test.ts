/** @fileoverview Независимые регрессии куллинга: области DOM, смена узла и геометрия камеры. */
import { afterEach, expect, it, vi } from 'vitest';
import { CANVAS_CULLED_ATTR, cullCanvasNodes } from '../canvas/cull-canvas-nodes';

/** Корни сценариев, которые должны оставаться подключёнными одновременно. */
const roots: HTMLElement[] = [];
afterEach(() => { roots.splice(0).forEach(root => root.remove()); vi.restoreAllMocks(); });

/**
 * Создаёт реальную вложенность камеры с узлами в координатах холста.
 * @param positions - Горизонтальные координаты узлов a, b, c.
 * @returns Корень, слой, обёртки и известные размеры узлов.
 */
function fixture(positions: number[]) {
  const root = document.createElement('div'); const content = document.createElement('div');
  Object.defineProperties(root, { clientWidth: { value: 800 }, clientHeight: { value: 600 } });
  content.setAttribute('data-canvas-content', ''); root.append(content); document.body.append(root); roots.push(root);
  const elements = positions.map((x, index) => {
    const element = document.createElement('div'); element.dataset.canvasNodeWrap = String.fromCharCode(97 + index);
    element.style.left = `${x}px`; element.style.top = '20px'; content.append(element); return element;
  });
  const sizes = new Map(elements.map(element => [element.dataset.canvasNodeWrap!, { width: 200, height: 100 }]));
  return { root, content, elements, sizes };
}

it('два подключённых холста с одинаковыми ID не переключают видимость чужих узлов', () => {
  const first = fixture([20]); const second = fixture([5000]);
  cullCanvasNodes(first.root, { x: 0, y: 0 }, 100, first.sizes, new Set(), 'same:a');
  cullCanvasNodes(second.root, { x: 0, y: 0 }, 100, second.sizes, new Set(), 'same:a');
  expect(first.elements[0].hasAttribute(CANVAS_CULLED_ATTR)).toBe(false);
  expect(second.elements[0].hasAttribute(CANVAS_CULLED_ATTR)).toBe(true);
});

it('замена средней DOM-ноды с прежними ID и количеством пересобирает её видимость', () => {
  const view = fixture([20, 5000, 7000]);
  cullCanvasNodes(view.root, { x: 0, y: 0 }, 100, view.sizes, new Set(), '3:a:c');
  const replacement = view.elements[1].cloneNode() as HTMLElement; replacement.removeAttribute(CANVAS_CULLED_ATTR);
  view.elements[1].replaceWith(replacement);
  cullCanvasNodes(view.root, { x: 0, y: 0 }, 100, view.sizes, new Set(), '3:a:c');
  expect(replacement.hasAttribute(CANVAS_CULLED_ATTR)).toBe(true);
  expect(view.elements[0].hasAttribute(CANVAS_CULLED_ATTR)).toBe(false);
});

it('переход 1%→100%→панорама сохраняет выбранную ноду и корректно показывает новую область', () => {
  const view = fixture([20, 5000]);
  cullCanvasNodes(view.root, { x: 0, y: 0 }, 1, view.sizes, new Set(), 'geometry');
  expect(view.elements.every(element => !element.hasAttribute(CANVAS_CULLED_ATTR))).toBe(true);
  cullCanvasNodes(view.root, { x: 0, y: 0 }, 100, view.sizes, new Set(['b']), 'geometry');
  expect(view.elements[1].hasAttribute(CANVAS_CULLED_ATTR)).toBe(false);
  cullCanvasNodes(view.root, { x: -5000, y: 0 }, 100, view.sizes, new Set(), 'geometry');
  expect(view.elements[0].hasAttribute(CANVAS_CULLED_ATTR)).toBe(true);
  expect(view.elements[1].hasAttribute(CANVAS_CULLED_ATTR)).toBe(false);
});

it('читает размеры всех порталов до первой записи скрытия DOM', () => {
  const view = fixture([5000]); const order: string[] = [];
  const setAttribute = view.elements[0].setAttribute.bind(view.elements[0]);
  vi.spyOn(view.elements[0], 'setAttribute').mockImplementation((name, value) => {
    if (name === CANVAS_CULLED_ATTR) order.push('write'); setAttribute(name, value);
  });
  for (let index = 0; index < 2; index++) {
    const portal = document.createElement('div'); portal.setAttribute('data-canvas-portal', ''); portal.style.left = '5000px';
    Object.defineProperties(portal, {
      offsetWidth: { get: () => { order.push('read'); return 100; } },
      offsetHeight: { get: () => { order.push('read'); return 100; } },
    });
    view.content.append(portal);
  }
  cullCanvasNodes(view.root, { x: 0, y: 0 }, 100, view.sizes, new Set(), 'portals');
  expect(order.filter(event => event === 'read')).toHaveLength(4);
  expect(order.indexOf('write')).toBeGreaterThan(order.lastIndexOf('read'));
});
