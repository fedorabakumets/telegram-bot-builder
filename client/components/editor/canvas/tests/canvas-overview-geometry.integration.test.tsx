/** @fileoverview Интеграция обзорного масштаба: геометрия настоящих карточек, линий и живой камеры. */
import { act, render } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import type { ComponentProps } from 'react';
import type { Node } from '@/types/bot';
import { CanvasContent } from '../canvas/canvas-content';
import { createCanvasOverviewStore } from '../canvas/canvas-overview-store';
import { createCanvasSpatialStore } from '../canvas/canvas-spatial-store';
import { paintEditorViewport } from '../canvas/paint-editor-viewport';

beforeEach(() => vi.stubGlobal('ResizeObserver', class {
  /** Наблюдение не подменяет переданную родителем геометрию реальных карточек. */ observe() {}
  /** Завершение наблюдения после удаления подробной карточки. */ disconnect() {}
}));
afterEach(() => vi.unstubAllGlobals());

/**
 * Создаёт содержимое листа с изображением, переходом и измеренной геометрией.
 * @returns Свойства настоящего слоя без сетевых обращений и изменения данных проекта.
 */
function properties(): ComponentProps<typeof CanvasContent> {
  const nodes = [
    { id: 'media-source', type: 'media', position: { x: 20, y: 40 },
      data: { buttons: [], attachedMedia: ['/uploads/fixture.png'], enableAutoTransition: true, autoTransitionTo: 'delay-target' } },
    { id: 'delay-target', type: 'delay', position: { x: 600, y: 500 }, data: { buttons: [], seconds: '3' } },
  ] as unknown as Node[];
  return { nodes, pan: { x: 0, y: 0 }, zoom: 100, zoomRef: { current: 100 }, panRef: { current: { x: 0, y: 0 } },
    selectedNodeId: null, onNodeSelect: vi.fn(), onNodeDelete: vi.fn(), onNodeMove: vi.fn(), onNodesUpdate: vi.fn(),
    onSizeChange: vi.fn(), nodeSizes: new Map([['media-source', { width: 320, height: 280 }], ['delay-target', { width: 208, height: 120 }]]),
  };
}
/**
 * Читает основную линию, сохраняя различие между декоративными и рабочими SVG-путями.
 * @param root - Контейнер отрисованного холста.
 * @returns Геометрия основной линии перехода.
 */
function connectionPath(root: HTMLElement): string | null {
  return root.querySelector('path[marker-end]')?.getAttribute('d') ?? null;
}

/**
 * Определяет полный слой по наличию тени у рабочего SVG-пути.
 * @param root - Контейнер отрисованного холста.
 * @returns Есть ли декоративная тень у связи.
 */
function hasConnectionShadow(root: HTMLElement): boolean {
  return root.querySelector('[data-canvas-edge-role="shadow"]') !== null;
}

it('переход full→overview→full сохраняет позиции, размеры, соединения и видимое медиа', () => {
  const props = properties();
  const view = render(<CanvasContent {...props} />);
  const path = connectionPath(view.container); expect(path).not.toBeNull();
  const wrapper = view.container.querySelector<HTMLElement>('[data-canvas-node-wrap="media-source"]')!;
  const card = wrapper.querySelector<HTMLElement>('[data-canvas-node]')!;
  const image = card.querySelector('img');
  const style = card.getAttribute('style');
  expect(image).not.toBeNull();
  expect(hasConnectionShadow(view.container)).toBe(true);
  view.rerender(<CanvasContent {...props} zoom={5} />);
  expect(hasConnectionShadow(view.container)).toBe(false);
  expect(wrapper.querySelector('[data-canvas-node]')).toBe(card);
  expect(card.querySelector('img')).toBe(image);
  expect(card.getAttribute('style')).toBe(style);
  expect([wrapper.style.left, wrapper.style.top]).toEqual(['20px', '40px']);
  expect(connectionPath(view.container)).toBe(path);
  view.rerender(<CanvasContent {...props} />);
  expect(hasConnectionShadow(view.container)).toBe(true);
  expect(card.querySelector('img')).toBe(image);
  expect(connectionPath(view.container)).toBe(path);
  expect(props.nodeSizes.get('media-source')).toEqual({ width: 320, height: 280 });
  expect(props.onNodeMove).not.toHaveBeenCalled(); expect(props.onNodesUpdate).not.toHaveBeenCalled();
});

it('живой zoom меняет подробность до коммита React, сохраняя непосредственно нарисованную камеру', () => {
  const props = properties(); const store = createCanvasOverviewStore();
  const view = render(<div data-testid="root"><CanvasContent {...props} overviewStore={store} /></div>);
  const root = view.getByTestId('root'); const content = root.querySelector<HTMLElement>('[data-canvas-content]')!;
  const path = connectionPath(root);
  const image = root.querySelector('[data-canvas-node] img');
  expect(image).not.toBeNull();
  expect(hasConnectionShadow(root)).toBe(true);
  act(() => { paintEditorViewport(root, { x: 120, y: 80 }, 5, true); store.publishFrame(5); });
  expect(content.style.transform).toBe('translate(120px, 80px) scale(0.05) translateZ(0)');
  expect(hasConnectionShadow(root)).toBe(false);
  expect(root.querySelector('[data-canvas-node] img')).toBe(image);
  expect(connectionPath(root)).toBe(path);
  act(() => { paintEditorViewport(root, { x: 120, y: 80 }, 100, true); store.publishFrame(100); });
  expect(content.style.transform).toBe('translate(120px, 80px) scale(1) translateZ(0)');
  expect(hasConnectionShadow(root)).toBe(true);
  expect(root.querySelector('[data-canvas-node] img')).toBe(image);
});

it('начальный обзор строит связи по приблизительным размерам и не изменяет кэш', () => {
  const props = { ...properties(), nodeSizes: new Map<string, { width: number; height: number }>() };
  const view = render(<CanvasContent {...props} initialOverview />);
  expect(hasConnectionShadow(view.container)).toBe(false);
  expect(view.container.querySelector('[data-canvas-node] img')).not.toBeNull();
  expect(connectionPath(view.container)).not.toBeNull();
  expect(connectionPath(view.container)).toMatch(/^M 340,140 C /);
  expect(connectionPath(view.container)).toMatch(/ 591,600$/);
  expect(props.nodeSizes.size).toBe(0);
});

it('раскрывает выбранную далёкую карточку при обзорном масштабе, сохраняя геометрию связи', () => {
  const props = properties();
  const [source, target] = props.nodes;
  const nodes = [{ ...source, position: { x: 40_000, y: 40 } }, target];
  const spatialStore = createCanvasSpatialStore({ width: 800, height: 600 });
  const stable = { ...props, nodes, spatialStore, zoom: 5 };
  const view = render(<CanvasContent {...stable} />);
  const path = connectionPath(view.container);
  const card = view.container.querySelector('[data-canvas-node-wrap="media-source"] [data-canvas-node]')!;
  expect(path).not.toBeNull();
  expect(card).toHaveAttribute('data-node-overview', 'true');
  expect(card.querySelector('img')).toBeNull();
  view.rerender(<CanvasContent {...stable} selectedNodeId="media-source" />);
  expect(card).not.toHaveAttribute('data-node-overview', 'true');
  expect(card.querySelector('img')).not.toBeNull();
  expect(connectionPath(view.container)).toBe(path);
});
