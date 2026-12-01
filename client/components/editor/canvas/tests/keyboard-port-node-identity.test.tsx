/** @fileoverview Разные клавиатуры с одинаковыми ID кнопок сохраняют собственную дробную геометрию портов. */
import { cleanup, render } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import type { Node } from '@/types/bot';
import { CanvasContent } from '../canvas/canvas-content';
import { OverviewSizeObserver } from './node-overview-fixture';
afterEach(() => { cleanup(); vi.restoreAllMocks(); vi.unstubAllGlobals(); });

it('не подменяет порт первой клавиатуры дробной позицией одноимённой кнопки второй', () => {
  vi.stubGlobal('ResizeObserver', OverviewSizeObserver);
  /** Находит ID через wrapper, независимо от атрибутов внутренней карточки. */
  const id = (element: HTMLElement) => element.matches('[data-button-id="btn_1"]')
    ? element.closest('[data-canvas-node-wrap]')?.getAttribute('data-canvas-node-wrap') : null;
  /** Карточка имеет настоящий border-2, который отсутствует в layout-эмуляции jsdom. */
  vi.spyOn(HTMLElement.prototype, 'clientLeft', 'get').mockImplementation(function (this: HTMLElement) { return this.matches('[data-canvas-node]') ? 2 : 0; });
  vi.spyOn(HTMLElement.prototype, 'clientTop', 'get').mockImplementation(function (this: HTMLElement) { return this.matches('[data-canvas-node]') ? 2 : 0; });
  vi.spyOn(HTMLElement.prototype, 'offsetLeft', 'get').mockImplementation(function (this: HTMLElement) { return id(this) === 'first' ? 100.25 : id(this) === 'second' ? 200.75 : 0; });
  vi.spyOn(HTMLElement.prototype, 'offsetTop', 'get').mockImplementation(function (this: HTMLElement) { return id(this) === 'first' ? 50.5 : id(this) === 'second' ? 150.25 : 0; });
  vi.spyOn(HTMLElement.prototype, 'offsetWidth', 'get').mockImplementation(function (this: HTMLElement) { return id(this) ? 16 : 0; });
  vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockImplementation(function (this: HTMLElement) { return id(this) ? 16 : 0; });
  vi.spyOn(HTMLElement.prototype, 'offsetParent', 'get').mockImplementation(function (this: HTMLElement) { return id(this) ? this.closest<HTMLElement>('[data-canvas-node]') : null; });
  const nodes = [
    ...['first', 'second'].map((nodeId, index) => ({ id: nodeId, type: 'keyboard', position: { x: 100, y: index * 300 }, data: { keyboardType: 'inline', buttons: [{ id: 'btn_1', text: nodeId, action: 'goto', target: 'target' }] } })),
    { id: 'target', type: 'delay', position: { x: 650, y: 200 }, data: { buttons: [], delay: 5 } },
  ] as unknown as Node[];
  const view = render(<div><CanvasContent nodes={nodes} pan={{ x: 0, y: 0 }} panRef={{ current: { x: 0, y: 0 } }} zoom={100}
    zoomRef={{ current: 100 }} selectedNodeId={null} onNodeSelect={vi.fn()} onNodeDelete={vi.fn()} onNodeMove={vi.fn()}
    onNodesUpdate={vi.fn()} onSizeChange={vi.fn()} nodeSizes={new Map(nodes.map(node => [node.id, { width: 320, height: 250 }]))}
    showPortals={false} projectId={28} /></div>);
  const paths = [...view.container.querySelectorAll('[data-canvas-edge-path]')].map(edge => edge.getAttribute('data-canvas-edge-path'));
  expect(paths[0]).toMatch(/^M 218\.25[ ,]+52\.5\b/);
  expect(paths[1]).toMatch(/^M 318\.75[ ,]+452\.25\b/);
});
