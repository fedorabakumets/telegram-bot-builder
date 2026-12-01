/** @fileoverview Настоящее содержимое канваса с близкой и далёкой медиа-нодами для проверки пространственной детализации. */
import { act, render } from '@testing-library/react';
import type { Node } from '@/types/bot';
import { vi } from 'vitest';
import { CanvasContent } from '../canvas/canvas-content';
import { createCanvasSpatialStore } from '../canvas/canvas-spatial-store';
import { cullCanvasNodes } from '../canvas/cull-canvas-nodes';
import { overviewTestNode } from './node-overview-fixture';

/**
 * Создаёт неподвижный проект: камера может меняться без записи координат или содержимого.
 * @returns Настоящие DOM-карточки, камера и счётчики обращений к данным проекта.
 */
export function spatialFixture() {
  const reads = new Map<string, number>();
  const originals = [120, 10000].map((x, index) => {
    const base = overviewTestNode();
    const node = { ...base, id: index === 0 ? 'near' : 'far', position: Object.freeze({ x, y: 120 }),
      data: Object.freeze({ ...base.data, imageUrl: `/uploads/28/${index === 0 ? 'near' : 'far'}.jpg`, attachedMedia: [] }) } as Node;
    return Object.freeze(node);
  });
  const nodes = originals.map(node => new Proxy(node, { get(target, key, receiver) {
    if (key === 'data') reads.set(target.id, (reads.get(target.id) ?? 0) + 1);
    return Reflect.get(target, key, receiver);
  } }));
  Object.freeze(nodes);
  const original = JSON.stringify(originals);
  const sizes = new Map(nodes.map(node => [node.id, { width: 360, height: 480 }]));
  const originalSizes = JSON.stringify([...sizes]);
  const spatialStore = createCanvasSpatialStore({ width: 800, height: 600 });
  const edit = vi.fn();
  const pan = { x: 0, y: 0 };
  const stable = { nodes, pan, panRef: { current: pan }, zoomRef: { current: 100 }, zoom: 100, onNodeSelect: vi.fn(),
    onNodeDelete: edit, onNodeMove: edit, onNodesUpdate: edit, onSizeChange: vi.fn(), nodeSizes: sizes,
    projectId: 28, showPortals: false, spatialStore };
  /** Строит полный компонент с неизменными проектом и камерой React.
   * @param selectedNodeId - Выбранный узел, которому нужен полный режим вне экрана.
   * @returns Рабочая область с настоящими карточками.
   */
  const content = (selectedNodeId: string | null = null) => <div data-testid="spatial-viewport">
    <CanvasContent {...stable} selectedNodeId={selectedNodeId} />
  </div>;
  const view = render(content());
  const viewport = view.getByTestId('spatial-viewport');
  vi.spyOn(viewport, 'getBoundingClientRect').mockReturnValue({ left: 0, top: 0, width: 800, height: 600 } as DOMRect);
  return { ...view, originals, original, sizes, originalSizes, edit, spatialStore,
    card: (id: string) => view.container.querySelector<HTMLElement>(`[data-canvas-node-wrap="${id}"] [data-canvas-node]`)!,
    select: (id: string | null) => view.rerender(content(id)),
    moveCamera: (x: number) => act(() => {
      /** Прогретую разметку скрывает тот же внешний куллинг, что и в кадре настоящего холста. */
      cullCanvasNodes(viewport, { x, y: 0 }, 100, sizes, new Set(), 'spatial-2', { width: 800, height: 600 });
      spatialStore.publishFrame({ x, y: 0 }, 100, 800, 600);
    }),
    dataReads: () => [...reads].reduce((total, [, count]) => total + count, 0),
  };
}
