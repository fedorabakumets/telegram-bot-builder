/** @fileoverview Настоящие клавиатура и OutputPort с постоянной геометрией для проверки возврата пространственного LOD. */
import { act, render } from '@testing-library/react';
import { vi } from 'vitest';
import type { Node } from '@/types/bot';
import { CanvasContent } from '../canvas/canvas-content';
import { createCanvasSpatialStore } from '../canvas/canvas-spatial-store';

/**
 * Монтирует настоящие layout-effect портов и позволяет менять только камеру либо измеренную позицию.
 * @returns Рабочая область, снимки проекта и изменение тестовой геометрии порта.
 */
export function keyboardPortLodFixture() {
  const layout = { left: 260.25, top: 140.5 };
  /** Отличает порт кнопки от обычных контейнеров при чтении layout-метрик. */
  const isButtonPort = (element: HTMLElement) => element.matches('[data-button-id="next"]');
  vi.spyOn(HTMLElement.prototype, 'offsetLeft', 'get').mockImplementation(function (this: HTMLElement) { return isButtonPort(this) ? layout.left : 0; });
  vi.spyOn(HTMLElement.prototype, 'offsetTop', 'get').mockImplementation(function (this: HTMLElement) { return isButtonPort(this) ? layout.top : 0; });
  vi.spyOn(HTMLElement.prototype, 'offsetWidth', 'get').mockImplementation(function (this: HTMLElement) { return isButtonPort(this) ? 16 : 0; });
  vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockImplementation(function (this: HTMLElement) { return isButtonPort(this) ? 16 : 0; });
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
  const edit = vi.fn();
  const view = render(<div><CanvasContent nodes={nodes} pan={pan} panRef={{ current: pan }} zoom={100}
    zoomRef={{ current: 100 }} selectedNodeId={null} onNodeSelect={vi.fn()} onNodeDelete={edit}
    onNodeMove={edit} onNodesUpdate={edit} onSizeChange={vi.fn()} nodeSizes={sizes}
    spatialStore={spatialStore} showPortals={false} projectId={28} /></div>);
  return { ...view, nodes, original, sizes, originalSizes, edit,
    card: () => view.container.querySelector<HTMLElement>('[data-canvas-node-wrap="keyboard"] [data-canvas-node]')!,
    camera: (y: number) => act(() => spatialStore.publishFrame({ x: 0, y }, 100, 800, 600)),
    setPortLayout: (left: number, top: number) => { layout.left = left; layout.top = top; },
    originalPath: () => view.container.querySelector('[data-canvas-edge-path]')!.getAttribute('data-canvas-edge-path')!,
  };
}
