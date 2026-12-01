/** @fileoverview Настоящий слой связей с дальними концами, точным портом кнопки и управляемой камерой. */
import { render } from '@testing-library/react';
import { vi } from 'vitest';
import type { Node } from '@/types/bot';
import { ConnectionsLayer } from '../canvas-node/connections-layer';
import { syncBoundedConnectionSvgs } from '../canvas-node/bounded-connections-viewport';
import { buttonPortKey } from '../canvas-node/button-port-key';

/**
 * Разбирает один фактически рисуемый кубический сегмент для независимой проверки его размеров.
 * @param d - SVG-путь сегмента.
 * @returns Четыре пары координат Безье.
 */
export function pathCoordinates(d: string): number[] {
  return d.match(/[-+]?(?:\d*\.)?\d+(?:e[-+]?\d+)?/gi)?.map(Number) ?? [];
}

/**
 * Монтирует настоящие SVG-портал и ConnectionEdge без подмены геометрии или оформления.
 * @param kind - Дальняя, наклонная или петляющая кривая либо точный порт кнопки.
 * @returns Исходные данные, SVG-пути и применение камеры без React-изменения проекта.
 */
export function clippedConnectionFixture(kind: 'cross' | 'curve' | 'button' | 'loop' = 'cross') {
  const button = kind === 'button';
  const nodes = [
    { id: 'source', type: button ? 'message' : 'delay', position: button ? { x: 10, y: 20 } : { x: kind === 'loop' ? 1000000 : -6000, y: kind === 'curve' ? -1000 : 100 },
      data: button ? { buttons: [{ id: 'exact-button', text: 'Далее', action: 'goto', target: 'target' }] }
        : { enableAutoTransition: true, autoTransitionTo: 'target' } },
    { id: 'target', type: 'delay', position: button ? { x: 650.5, y: 100.25 } : { x: kind === 'loop' ? 1000 : 7000, y: kind === 'curve' ? 1200 : 100 }, data: { buttons: [] } },
  ] as unknown as Node[];
  nodes.forEach(node => { Object.freeze(node.position); Object.freeze(node.data); Object.freeze(node); });
  Object.freeze(nodes);
  const original = JSON.stringify(nodes);
  const sizes = new Map(nodes.map(node => [node.id, { width: button ? 320 : 200, height: button ? 111.5 : 100 }]));
  const offsets = button ? new Map([[buttonPortKey('source', 'exact-button'), { x: 100.25, y: 140.5 }]]) : undefined;
  const remove = vi.fn();
  const view = render(<div data-canvas-drop-zone="" data-testid="clipped-viewport" ref={element => {
    if (element) Object.defineProperties(element, { clientWidth: { configurable: true, value: 800 }, clientHeight: { configurable: true, value: 600 } });
  }}><div data-canvas-content="" style={{ transform: `translate(0px, 0px) scale(${button ? 1 : 0.01})`, transition: 'none' }}>
    <ConnectionsLayer nodes={nodes} nodeSizes={sizes} buttonPortYOffsets={offsets} draggingNodeId="source" onConnectionDelete={remove} />
  </div></div>);
  const root = view.getByTestId('clipped-viewport');
  const content = root.querySelector<HTMLElement>('[data-canvas-content]')!;
  const edge = root.querySelector<SVGGElement>('[data-canvas-edge-bounds]')!;
  /** Меняет только прямую камеру мирового SVG-слоя.
   * @param x - Экранное смещение по X.
   * @param zoom - Масштаб в процентах.
   */
  const camera = (x: number, zoom: number) => {
    content.style.transform = `translate(${x}px, 0px) scale(${zoom / 100})`;
    syncBoundedConnectionSvgs(root, { x, y: 0 }, zoom, { width: 800, height: 600 });
  };
  camera(0, button ? 100 : 1);
  return { ...view, nodes, original, remove, root, edge, camera,
    paths: (role: string) => Array.from(edge.querySelectorAll<SVGPathElement>(`path[data-canvas-edge-role="${role}"]`)),
  };
}
