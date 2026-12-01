/** @fileoverview Единая политика продвижения слоя между настоящими кадрами камеры и React-перерендерами содержимого. */
import { useCallback, useRef } from 'react';
import { act, fireEvent, render } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { CanvasContent } from '../canvas/canvas-content';
import { useCanvasViewport } from '../canvas/use-canvas-viewport';
import { paintEditorViewport } from '../canvas/paint-editor-viewport';
import { cleanupMobileViewport, installMobileFrames, paintMobileFrame } from './mobile-viewport-fixture';
import type { Node } from '@/types/bot';

/** Неизменные данные отделяют перерисовку предка от редактирования сценария. */
const nodes: Node[] = [];
/** Неизменная карта размеров пустого тестового листа. */
const sizes = new Map<string, { /** Ширина карточки. */ width: number; /** Высота карточки. */ height: number }>();
/** Пустая команда проекта исключает побочные изменения сценария. */
function noop(): void {}
/** Актуальная камера настоящего хука, а не модель его внутренних флагов. */
type Camera = ReturnType<typeof useCanvasViewport>;

/**
 * Соединяет публичный контракт камеры с настоящим React-содержимым холста.
 * @param props - Метка перерендера предка и получатель наблюдаемой камеры.
 * @returns Настоящий слой, читающий live-положение и отдельную политику продвижения.
 */
function CameraContent({ revision, onCamera }: {
  /** Внешнее обновление, аналогичное доставке ResizeObserver или нового состояния предка. */ revision: number;
  /** Получает текущие команды и refs камеры для проверки результата жеста. */ onCamera: (camera: Camera) => void;
}) {
  const root = useRef<HTMLDivElement>(null);
  const paintFrame = useCallback((pan: { x: number; y: number }, zoom: number, promote = false) => {
    if (root.current) paintEditorViewport(root.current, pan, zoom, promote, { width: 800, height: 600 });
  }, []);
  const camera = useCanvasViewport({ canvasRef: root, paintFrame, isEmptyTarget: () => true });
  onCamera(camera);
  return <div ref={root} data-testid="viewport" data-canvas-drop-zone="" data-parent-revision={revision}>
    <CanvasContent nodes={nodes} nodeSizes={sizes} selectedNodeId={null} onNodeSelect={noop}
      onNodeMove={noop} onNodeDelete={noop} onSizeChange={noop}
      pan={camera.viewportLiveRef.current ? camera.panRef.current : camera.pan}
      zoom={camera.viewportLiveRef.current ? camera.zoomRef.current : camera.zoom}
      panRef={camera.panRef} zoomRef={camera.zoomRef} disableTransition={!camera.animateTransform}
      promoteLayer={camera.promoteLayerRef.current} />
  </div>;
}
beforeEach(installMobileFrames);
afterEach(cleanupMobileViewport);

it('живой чистый pan остаётся двумерным после независимого перерендера предка', () => {
  let latest!: Camera;
  const onCamera = (camera: Camera) => { latest = camera; };
  const view = render(<CameraContent revision={0} onCamera={onCamera} />);
  const root = view.getByTestId('viewport'); const content = root.querySelector<HTMLElement>('[data-canvas-content]')!;
  fireEvent.wheel(root, { deltaX: 0, deltaY: 120 }); paintMobileFrame();
  const painted = content.style.transform;
  expect(latest.viewportLiveRef.current).toBe(true); expect(latest.promoteLayerRef.current).toBe(false);
  expect(painted).toBe('translate(0px, -120px) scale(1)');
  view.rerender(<CameraContent revision={1} onCamera={onCamera} />);
  expect(content.style.transform).toBe(painted); expect(content.style.transform).not.toContain('translateZ');
});

it('zoom сохраняет продвижение при перерендерах, а завершение жеста возвращает React и DOM к 2D', () => {
  let latest!: Camera;
  const onCamera = (camera: Camera) => { latest = camera; };
  const view = render(<CameraContent revision={0} onCamera={onCamera} />);
  const root = view.getByTestId('viewport'); const content = root.querySelector<HTMLElement>('[data-canvas-content]')!;
  vi.spyOn(root, 'getBoundingClientRect').mockReturnValue({ left: 0, top: 0, width: 800, height: 600 } as DOMRect);
  fireEvent.wheel(root, { deltaY: 20, ctrlKey: true, clientX: 400, clientY: 300 }); paintMobileFrame();
  const painted = content.style.transform;
  expect(latest.promoteLayerRef.current).toBe(true); expect(painted).toContain('translateZ(0)');
  view.rerender(<CameraContent revision={1} onCamera={onCamera} />);
  expect(content.style.transform).toBe(painted);
  act(() => vi.advanceTimersByTime(100)); paintMobileFrame(); paintMobileFrame();
  expect(latest.viewportLiveRef.current).toBe(false); expect(latest.promoteLayerRef.current).toBe(false);
  view.rerender(<CameraContent revision={2} onCamera={onCamera} />);
  expect(content.style.transform).toBe('translate(120px, 90px) scale(0.7)');
  fireEvent.wheel(root, { deltaY: 10 }); paintMobileFrame();
  view.rerender(<CameraContent revision={3} onCamera={onCamera} />);
  expect(latest.promoteLayerRef.current).toBe(false); expect(content.style.transform).not.toContain('translateZ');
});
