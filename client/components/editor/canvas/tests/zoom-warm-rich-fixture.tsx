/** @fileoverview Настоящая цепочка viewport, paint, stores, история и насыщенный CanvasContent для регрессий zoom. */
import { useCallback, useLayoutEffect, useRef, useState } from 'react';
import { act, fireEvent, render } from '@testing-library/react';
import { vi } from 'vitest';
import { botDataSchema, type BotDataWithSheets } from '@shared/schema';
import type { Node } from '@/types/bot';
import { CanvasContent } from '../canvas/canvas-content';
import { useCanvasViewport } from '../canvas/use-canvas-viewport';
import { useBotEditor } from '../canvas/use-bot-editor';
import { paintEditorViewport } from '../canvas/paint-editor-viewport';
import { createCanvasSpatialStore } from '../canvas/canvas-spatial-store';
import { createCanvasOverviewStore } from '../canvas/canvas-overview-store';
import { paintMobileFrame, finishMobileFrames } from './mobile-viewport-fixture';

/** Неизменные исходные данные с изображением, видео, клавиатурой и связью. */
const base = botDataSchema.parse({ nodes: [
  { id: 'media', type: 'message', position: { x: 120.25, y: 120.5 }, data: { messageText: 'Изображение и видео', buttons: [], imageUrl: '/uploads/28/warm.jpg', attachedMedia: ['/uploads/28/warm.mp4'], keyboardType: 'none' } },
  { id: 'keyboard', type: 'keyboard', position: { x: 460.25, y: 120.5 }, data: { keyboardType: 'inline', buttons: [{ id: 'next', text: 'Продолжить', action: 'goto', target: 'media' }] } },
] });

/**
 * Монтирует настоящие компоненты и управляет только публичными командами редактора/камеры.
 * @param startZoom - Масштаб первого кадра, до монтирования карточек.
 * @param count - Число карточек небольшого пользовательского листа.
 * @returns DOM, хранилища и команды реального viewport.
 */
export function zoomWarmRichFixture(startZoom = 33, count = 2) {
  /** Дополнительные карточки остаются внутри viewport при малом масштабе без изменения базовой пары. */
  const initial = botDataSchema.parse({ nodes: [...base.nodes, ...Array.from({ length: Math.max(0, count - 2) }, (_, index) => ({
    ...base.nodes[index % 2], id: `extra-${index}`, position: { x: 120 + index % 3 * 340, y: 460 + Math.floor(index / 3) * 400 },
  }))] });
  const spatialStore = createCanvasSpatialStore({ width: 800, height: 600 });
  const overviewStore = createCanvasOverviewStore();
  const sizes = new Map(initial.nodes.map(node => [node.id, { width: 320, height: 300 }]));
  const sizeChange = vi.fn();
  /** Наблюдаемые публичные команды последнего React-коммита. */
  let latest!: { camera: ReturnType<typeof useCanvasViewport>; editor: ReturnType<typeof useBotEditor> };
  /**
   * Связывает реальные paint/store callbacks с обычным React-коммитом редактора.
   * @param props - Изолированная область листа.
   * @returns Настоящий корень камеры и содержимое.
   */
  function Scene({ scope }: { /** Текущий лист. */ scope: string }) {
    const root = useRef<HTMLDivElement>(null);
    const [ready, setReady] = useState(false);
    const editor = useBotEditor(initial, `28:${scope}`);
    const paint = useCallback((pan: { x: number; y: number }, zoom: number, promote = false) => {
      if (root.current) paintEditorViewport(root.current, pan, zoom, promote, { width: 800, height: 600 });
      spatialStore.publishFrame(pan, zoom, 800, 600);
      overviewStore.publishFrame(zoom);
    }, []);
    const camera = useCanvasViewport({ canvasRef: root, isEmptyTarget: () => true, paintFrame: paint });
    latest = { camera, editor };
    useLayoutEffect(() => { camera.setZoom(startZoom); setReady(true); }, []);
    useLayoutEffect(() => {
      spatialStore.commitCamera(camera.pan, camera.zoom, 800, 600);
      overviewStore.commitZoom(camera.zoom);
    }, [camera.pan, camera.zoom]);
    /** Полный формат текущего листа нужен CanvasContent; useBotEditor выше получает плоский legacy-снимок. */
    const sheetData: BotDataWithSheets = {
      activeSheetId: scope, version: 2,
      sheets: [{ id: scope, name: 'Тестовый лист', nodes: editor.nodes,
        viewState: { pan: camera.pan, zoom: camera.zoom } }],
    };
    return <div ref={root} data-testid="warm-viewport" data-canvas-drop-zone="">
      {ready && <CanvasContent nodes={editor.nodes as Node[]} nodeSizes={sizes}
        pan={camera.viewportLiveRef.current ? camera.panRef.current : camera.pan}
        zoom={camera.viewportLiveRef.current ? camera.zoomRef.current : camera.zoom}
        panRef={camera.panRef} zoomRef={camera.zoomRef} disableTransition
        spatialStore={spatialStore} overviewStore={overviewStore}
        selectedNodeId={null} onNodeSelect={vi.fn()} onNodeMove={vi.fn()} onNodeDelete={editor.deleteNode}
        onSizeChange={sizeChange} projectId={28} showPortals={false}
        botData={sheetData} />}
    </div>;
  }
  const view = render(<Scene scope="sheet-a" />);
  const root = view.getByTestId('warm-viewport');
  Object.defineProperties(root, { clientWidth: { value: 800 }, clientHeight: { value: 600 } });
  vi.spyOn(root, 'getBoundingClientRect').mockReturnValue({ left: 100, top: 50, width: 800, height: 600 } as DOMRect);
  return { ...view, root, spatialStore, sizeChange, original: structuredClone(initial), latest: () => latest,
    /** Пересекает LOD настоящим wheel и завершает публичный цикл камеры. */
    wheelTo: (zoom: number) => {
      for (let frame = 0; frame < 20; frame++) {
        const current = latest.camera.zoomRef.current;
        if (Math.abs(current - zoom) < .00001) break;
        const factor = Math.max(.7, Math.min(1.4, zoom / current));
        fireEvent.wheel(root, { ctrlKey: true, clientX: 260, clientY: 210, deltaY: (1 - factor) / .015 });
        paintMobileFrame();
      }
      act(() => vi.advanceTimersByTime(120));
      finishMobileFrames();
    },
    switchScope: () => view.rerender(<Scene scope="sheet-b" />),
  };
}
