/** @fileoverview Настоящие124медиа-карточки и spatial store для разделения прогретого DOM и видимой детализации. */
import { act, render } from '@testing-library/react';
import { vi } from 'vitest';
import { botDataSchema, type BotDataWithSheets } from '@shared/schema';
import { CanvasContent } from '../canvas/canvas-content';
import { createCanvasSpatialStore } from '../canvas/canvas-spatial-store';
import { createCanvasOverviewStore } from '../canvas/canvas-overview-store';
import { paintEditorViewport } from '../canvas/paint-editor-viewport';
import { cullCanvasNodes } from '../canvas/cull-canvas-nodes';

/**
 * Прогревает все карточки реальным первым рендером в большой области, затем позволяет сузить viewport.
 * @param coldLowZoom - Начать с малого viewport на6%, без прогрева удалённых карточек.
 * @returns DOM, публичные команды камеры и текущие исходные данные.
 */
export function retainedVisibleDetailFixture(coldLowZoom = false) {
  const data = botDataSchema.parse({ nodes: Array.from({ length: 124 }, (_, index) => ({
    id: `warm-${index}`, type: 'message', position: { x: 120.25, y: 120.5 + index * 800 },
    data: { messageText: `Сообщение ${index}`, imageUrl: `/uploads/28/warm-${index}.jpg`, keyboardType: 'inline',
      buttons: [{ id: `button-${index}`, text: 'Продолжить', action: 'goto', target: `warm-${(index + 1) % 124}` }] },
  })) });
  let nodes = data.nodes;
  const original = structuredClone(data);
  const sizes = new Map(nodes.map(node => [node.id, { width: 320, height: 300 }]));
  const spatialStore = createCanvasSpatialStore({ width: 800, height: coldLowZoom ? 600 : 100000 });
  const overviewStore = createCanvasOverviewStore();
  const panRef = { current: { x: 0, y: 0 } }; const zoomRef = { current: coldLowZoom ? 6 : 100 };
  let scope = 'sheet-a'; let height = coldLowZoom ? 600 : 100000;
  const edit = vi.fn(); const select = vi.fn(); const sizeChange = vi.fn();
  /** Строит полный формат текущего листа без приведения неполного объекта к схеме. */
  const sheet = (): BotDataWithSheets => ({ version: 2, activeSheetId: scope,
    sheets: [{ id: scope, name: 'Тестовый лист', nodes, viewState: { pan: panRef.current, zoom: zoomRef.current } }] });
  /** Стабильные callbacks отделяют обновления пространственной камеры от редакторских команд. */
  const content = () => <div data-testid="visible-retained-root" data-canvas-drop-zone="">
    <CanvasContent nodes={nodes} nodeSizes={sizes} pan={panRef.current} zoom={zoomRef.current}
      panRef={panRef} zoomRef={zoomRef} spatialStore={spatialStore} overviewStore={overviewStore}
      selectedNodeId={null} onNodeSelect={select} onNodeMove={edit} onNodeDelete={edit}
      onNodesUpdate={edit} onSizeChange={sizeChange} projectId={28} botData={sheet()} showPortals={false} disableTransition />
  </div>;
  const view = render(content());
  const root = view.getByTestId('visible-retained-root');
  /** Публикует ту же последовательность camera→spatial→overview→React, что и редактор. */
  const camera = (y: number, zoom = 33, viewportHeight = 600) => act(() => {
    height = viewportHeight; panRef.current = { x: 0, y }; zoomRef.current = zoom;
    paintEditorViewport(root, panRef.current, zoom, false, { width: 800, height });
    cullCanvasNodes(root, panRef.current, zoom, sizes, new Set(), nodes.map(node => node.id).join('|'), { width: 800, height });
    spatialStore.publishFrame(panRef.current, zoom, 800, height);
    overviewStore.publishFrame(zoom);
    view.rerender(content());
    spatialStore.commitCamera(panRef.current, zoom, 800, height);
    overviewStore.commitZoom(zoom);
    /** Повторяет post-commit cull-sync после возможного монтирования новых карточек. */
    cullCanvasNodes(root, panRef.current, zoom, sizes, new Set(), nodes.map(node => node.id).join('|'), { width: 800, height });
  });
  return { ...view, spatialStore, original, edit, camera,
    node: (index: number) => view.container.querySelector<HTMLElement>(`[data-canvas-node-wrap="warm-${index}"]`)!,
    rich: (index: number) => view.container.querySelector<HTMLElement>(`[data-canvas-node-wrap="warm-${index}"] [data-canvas-rich-details]`)!,
    /** Удаляет узел из реального immutable списка, не меняя сохранённые данные остальных. */
    remove: (index: number) => act(() => { nodes = nodes.filter(node => node.id !== `warm-${index}`); view.rerender(content()); }),
    /** Новый лист не должен наследовать прогретый DOM старой области. */
    switchScope: () => act(() => { scope = 'sheet-b'; view.rerender(content()); }),
    currentNodes: () => nodes,
  };
}
