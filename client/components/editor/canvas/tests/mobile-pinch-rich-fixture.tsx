/** @fileoverview Настоящая камера и богатые карточки с каналами пространственного и масштабного LOD. */
import { act, render } from '@testing-library/react';
import { useLayoutEffect, useRef, type ComponentProps } from 'react';
import { vi } from 'vitest';
import type { Node } from '@/types/bot';
import { CanvasContent } from '../canvas/canvas-content';
import { useCanvasViewport } from '../canvas/use-canvas-viewport';
import { createCanvasOverviewStore } from '../canvas/canvas-overview-store';
import { createCanvasSpatialStore } from '../canvas/canvas-spatial-store';
import { paintEditorViewport } from '../canvas/paint-editor-viewport';
import { cullCanvasNodes } from '../canvas/cull-canvas-nodes';
import { overviewTestNode } from './node-overview-fixture';
import { finishMobileFrames } from './mobile-viewport-fixture';

/** Монтирует камеру, медиа и порты без сети и изменения проекта.
 * @returns Реальный DOM, доступ к текущей камере и неизменяемому проекту.
 * @param options - Выбранный узел либо источник активной связи, сохраняющие полный режим.
 */
export function mobilePinchRichFixture(options: Partial<Pick<ComponentProps<typeof CanvasContent>, 'selectedNodeId' | 'draftConnection'>> = {}) {
  const nodes = Object.freeze([overviewTestNode(), Object.freeze({ id: 'keyboard', type: 'keyboard',
    position: Object.freeze({ x: 500, y: 200 }), data: Object.freeze({ keyboardType: 'inline',
      buttons: Object.freeze([{ id: 'next', text: 'Продолжить', action: 'goto', target: 'overview-message' }]) }) })]) as unknown as Node[];
  const original = JSON.stringify(nodes), edit = vi.fn(), noop = vi.fn();
  const sizes = new Map(nodes.map(node => [node.id, { width: 360, height: 480 }]));
  const spatialStore = createCanvasSpatialStore({ width: 390, height: 844 });
  const overviewStore = createCanvasOverviewStore();
  const keepIds = new Set([options.selectedNodeId, options.draftConnection?.fromNodeId].filter((id): id is string => !!id));
  const signature = nodes.map(node => node.id).join('|');
  let camera!: ReturnType<typeof useCanvasViewport>;
  /** Связывает реальные хуки ровно так же, как корневой холст, включая завершённый снимок каналов. */
  function Scene() {
    const root = useRef<HTMLDivElement>(null);
    camera = useCanvasViewport({ canvasRef: root,
      /** Фон камеры исключает реальные узлы, порты и управляющие элементы. */
      isEmptyTarget: target => !target.closest('[data-canvas-node],[data-canvas-controls],[data-port-type]'),
      paintFrame: (pan, zoom, promote) => {
      if (root.current) {
        paintEditorViewport(root.current, pan, zoom, promote, { width: 390, height: 844 });
        cullCanvasNodes(root.current, pan, zoom, sizes, keepIds, signature, { width: 390, height: 844 });
      }
      spatialStore.publishFrame(pan, zoom, 390, 844); overviewStore.publishFrame(zoom);
    } });
    useLayoutEffect(() => {
      if (camera.viewportLiveRef.current) return;
      spatialStore.commitCamera(camera.pan, camera.zoom, 390, 844); overviewStore.commitZoom(camera.zoom);
    }, [camera.pan, camera.zoom]);
    return <div ref={root} data-testid="pinch-root" data-canvas-drop-zone>
      <button data-canvas-controls>Масштаб</button>
      <CanvasContent nodes={nodes} pan={camera.pan} zoom={camera.zoom} panRef={camera.panRef} zoomRef={camera.zoomRef}
        spatialStore={spatialStore} overviewStore={overviewStore} nodeSizes={sizes} selectedNodeId={null} {...options}
        onNodeSelect={noop} onNodeMove={edit} onNodeDelete={edit} onNodesUpdate={edit} onSizeChange={noop} projectId={28} showPortals={false} />
    </div>;
  }
  const view = render(<Scene />), root = view.getByTestId('pinch-root');
  Object.defineProperties(root, { clientWidth: { configurable: true, value: 390 }, clientHeight: { configurable: true, value: 844 } });
  vi.spyOn(root, 'getBoundingClientRect').mockReturnValue({ left: 0, top: 0, width: 390, height: 844 } as DOMRect);
  act(() => camera.setZoomLevel(33)); finishMobileFrames();
  return { ...view, root, nodes, original, edit, spatialStore, overviewStore,
    camera: () => camera,
    card: (id: string) => root.querySelector<HTMLElement>(`[data-canvas-node-wrap="${id}"] [data-canvas-node]`)!,
  };
}
