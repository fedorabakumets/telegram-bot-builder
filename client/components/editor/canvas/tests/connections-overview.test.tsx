/** @fileoverview Проверка обзорных связей: меньше декоративных SVG-путей при неизменной геометрии и удалении. */
import { createElement } from 'react';
import { afterEach, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render } from '@testing-library/react';
import type { Node } from '@/types/bot';
import { ConnectionsLayer } from '../canvas-node/connections-layer';

/** Узлы с обычным переходом и отдельным выходом inline-кнопки. */
const nodes = [
  { id: 'from', type: 'message', position: { x: 10, y: 30 }, data: {
    enableAutoTransition: true, autoTransitionTo: 'to',
    buttons: [{ id: 'button', text: 'Дальше', action: 'goto', target: 'to' }],
  } },
  { id: 'to', type: 'message', position: { x: 510, y: 230 }, data: { buttons: [] } },
] as Node[];
/** Измеренные размеры узлов не меняются при переключении детализации. */
const nodeSizes = new Map(nodes.map(node => [node.id, { width: 320, height: 120 }]));
/** Измеренный порт кнопки должен сохраняться и в обзорном режиме. */
const buttonPortYOffsets = new Map([['button', { x: 310, y: 95 }]]);

/**
 * Читает геометрию, стиль и стрелки основных линий, исключая декоративные копии.
 * @param root - Контейнер отрисованного слоя.
 * @returns Значимые атрибуты каждой основной линии.
 */
function mainLines(root: HTMLElement): Array<Array<string | null>> {
  return Array.from(root.querySelectorAll('path[marker-end]')).map(path =>
    ['d', 'stroke', 'stroke-width', 'stroke-opacity', 'stroke-dasharray', 'marker-end']
      .map(attribute => path.getAttribute(attribute)));
}

afterEach(cleanup);

it('оставляет те же кривые, порты и стрелки, сокращая три пути на связь до двух', () => {
  const props = { nodes, nodeSizes, buttonPortYOffsets };
  const view = render(createElement(ConnectionsLayer, props));
  const original = mainLines(view.container);
  expect(view.container.querySelectorAll('path')).toHaveLength(6);
  view.rerender(createElement(ConnectionsLayer, { ...props, overview: true }));
  expect(mainLines(view.container)).toEqual(original);
  expect(view.container.querySelectorAll('path')).toHaveLength(4);
  expect(view.container.querySelectorAll('path[stroke="transparent"]')).toHaveLength(2);
  expect(view.container.querySelector('filter')).toBeNull();
  view.rerender(createElement(ConnectionsLayer, props));
  expect(view.container.querySelectorAll('path')).toHaveLength(6);
  expect(mainLines(view.container)).toEqual(original);
});

it('сохраняет активные стрелки без свечения и позволяет удалить связь через ту же область наведения', () => {
  const onConnectionDelete = vi.fn();
  const onConnectionHover = vi.fn();
  const view = render(createElement(ConnectionsLayer, {
    nodes, nodeSizes, buttonPortYOffsets, overview: true,
    draggingNodeId: 'from', onConnectionDelete, onConnectionHover,
  }));
  const svg = view.container.querySelector('svg')!;
  Object.defineProperty(svg, 'createSVGPoint', { value: () => ({ x: 0, y: 0, matrixTransform: () => ({ x: 150, y: 70 }) }) });
  Object.defineProperty(svg, 'getScreenCTM', { value: () => ({ inverse: () => ({}) }) });
  expect(view.container.querySelectorAll('path[filter]')).toHaveLength(0);
  expect(view.container.querySelector('path[marker-end]')?.getAttribute('marker-end')).toBe('url(#arrow-auto-active)');
  const hit = view.container.querySelector('path[stroke="transparent"]')!;
  fireEvent.mouseOver(hit);
  fireEvent.mouseMove(hit, { clientX: 150, clientY: 70 });
  expect(onConnectionHover).toHaveBeenCalledWith('from', 'to');
  const remove = view.container.querySelector('g[transform]');
  expect(remove).not.toBeNull();
  fireEvent.click(remove!);
  expect(onConnectionDelete).toHaveBeenCalledExactlyOnceWith('from', 'to', 'auto-transition');
});
