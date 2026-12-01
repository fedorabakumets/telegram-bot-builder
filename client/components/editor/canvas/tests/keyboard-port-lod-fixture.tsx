/** @fileoverview Настоящие клавиатура и OutputPort с постоянной геометрией для проверки возврата пространственного LOD. */
import { act, render } from '@testing-library/react';
import { vi } from 'vitest';
import type { Node } from '@/types/bot';
import { CanvasContent } from '../canvas/canvas-content';
import { createCanvasSpatialStore } from '../canvas/canvas-spatial-store';
import { createCanvasOverviewStore } from '../canvas/canvas-overview-store';
import { OverviewSizeObserver } from './node-overview-fixture';
import { cullCanvasNodes } from '../canvas/cull-canvas-nodes';
import { paintEditorViewport } from '../canvas/paint-editor-viewport';

/**
 * Монтирует настоящие layout-effect портов и позволяет менять только камеру либо измеренную позицию.
 * @returns Рабочая область, снимки проекта и изменение тестовой геометрии порта.
 */
export function keyboardPortLodFixture() {
  const layout = { left: 260.25, top: 140.5 };
  /** Отличает порт кнопки от обычных контейнеров при чтении layout-метрик. */
  const isButtonPort = (element: HTMLElement) => element.matches('[data-button-id="next"]');
  /** Настоящая карточка border-2 смещает padding-origin offsetParent на два layout-пикселя. */
  vi.spyOn(HTMLElement.prototype, 'clientLeft', 'get').mockImplementation(function (this: HTMLElement) { return this.matches('[data-canvas-node]') ? 2 : 0; });
  vi.spyOn(HTMLElement.prototype, 'clientTop', 'get').mockImplementation(function (this: HTMLElement) { return this.matches('[data-canvas-node]') ? 2 : 0; });
  vi.spyOn(HTMLElement.prototype, 'offsetLeft', 'get').mockImplementation(function (this: HTMLElement) { return isButtonPort(this) ? layout.left : 0; });
  vi.spyOn(HTMLElement.prototype, 'offsetTop', 'get').mockImplementation(function (this: HTMLElement) { return isButtonPort(this) ? layout.top : 0; });
  /** jsdom эмулирует настоящий CSSdisplay:none для внешнего cull и старого скрытого preview. */
  const isHidden = (element: HTMLElement) => !!element.closest('[data-canvas-culled]') || element.closest<HTMLElement>('[data-canvas-rich-details]')?.style.display === 'none';
  vi.spyOn(HTMLElement.prototype, 'offsetWidth', 'get').mockImplementation(function (this: HTMLElement) { return isHidden(this) ? 0 : isButtonPort(this) ? 16 : this.matches('[data-canvas-node]') ? 320 : 0; });
  vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockImplementation(function (this: HTMLElement) { return isHidden(this) ? 0 : isButtonPort(this) ? 16 : this.matches('[data-canvas-node]') ? 300 : 0; });
  vi.spyOn(HTMLElement.prototype, 'offsetParent', 'get').mockImplementation(function (this: HTMLElement) {
    return isButtonPort(this) ? this.closest<HTMLElement>('[data-canvas-node]') : null;
  });
  const nodes = [
    { id: 'keyboard', type: 'keyboard', position: { x: 120, y: 120 }, data: { keyboardType: 'inline',
      buttons: [{ id: 'next', text: 'Следующий шаг', action: 'goto', target: 'target' }] } },
    { id: 'target', type: 'delay', position: { x: 650, y: 150 }, data: { buttons: [], delay: 5 } },
  ] as unknown as Node[];
  nodes.forEach(node => { Object.freeze(node.position); Object.freeze(node.data.buttons); Object.freeze(node.data); Object.freeze(node); });
  Object.freeze(nodes);
  const original = JSON.stringify(nodes);
  const sizes = new Map(nodes.map(node => [node.id, { width: 320, height: 300 }]));
  const originalSizes = JSON.stringify([...sizes]);
  const pan = { x: 0, y: 0 };
  const spatialStore = createCanvasSpatialStore({ width: 800, height: 600 });
  const overviewStore = createCanvasOverviewStore();
  const zoomRef = { current: 100 };
  const edit = vi.fn();
  const select = vi.fn(); const sizeChange = vi.fn(); const panRef = { current: pan };
  /** Меняет масштаб в том же экземпляре холста, сохраняя реальные кэши портов и геометрии. */
  const content = (zoom: number) => <div><CanvasContent nodes={nodes} pan={pan} panRef={panRef} zoom={zoom}
    zoomRef={zoomRef} selectedNodeId={null} onNodeSelect={select} onNodeDelete={edit}
    onNodeMove={edit} onNodesUpdate={edit} onSizeChange={sizeChange} nodeSizes={sizes}
    spatialStore={spatialStore} overviewStore={overviewStore} showPortals={false} projectId={28} /></div>;
  const view = render(content(100));
  /** Настоящая native pipeline рисует и применяет внешний cull до публикации пространственного снимка. */
  const paintAndCull = () => {
    const root = view.container.firstElementChild as HTMLElement;
    const viewport = { width: 800, height: 600 };
    paintEditorViewport(root, panRef.current, zoomRef.current, false, viewport);
    cullCanvasNodes(root, panRef.current, zoomRef.current, sizes, new Set(), '2:keyboard:target', viewport);
  };
  return { ...view, nodes, original, sizes, originalSizes, edit,
    card: () => view.container.querySelector<HTMLElement>('[data-canvas-node-wrap="keyboard"] [data-canvas-node]')!,
    wrapper: () => view.container.querySelector<HTMLElement>('[data-canvas-node-wrap="keyboard"]')!,
    overview: (zoom: number) => act(() => {
      zoomRef.current = zoom;
      paintAndCull();
      overviewStore.publishFrame(zoom);
      spatialStore.publishFrame(pan, zoom, 800, 600);
      view.rerender(content(zoom));
      overviewStore.commitZoom(zoom);
    }),
    /** Перемещает только живую камеру, сохраняя масштаб и богатый DOM уже посещённой клавиатуры. */
    camera: (y: number) => act(() => {
      panRef.current = { x: 0, y };
      paintAndCull();
      spatialStore.publishFrame(panRef.current, zoomRef.current, 800, 600);
    }),
    setPortLayout: (left: number, top: number) => { layout.left = left; layout.top = top; },
    /** Доставляет только настоящее наблюдение порта: неизменный размер внешней карточки не даёт уведомления. */
    resizePort: (width = 16, height = 16) => act(() => OverviewSizeObserver.instances.filter(observer => observer.target?.matches('[data-button-id="next"]'))
      .forEach(observer => observer.measure(width, height))),
    originalPath: () => view.container.querySelector('[data-canvas-edge-path]')!.getAttribute('data-canvas-edge-path')!,
  };
}
