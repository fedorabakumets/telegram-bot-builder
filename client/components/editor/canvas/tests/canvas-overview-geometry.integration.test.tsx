/** @fileoverview Интеграция обзорного масштаба: геометрия настоящих карточек, линий и живой камеры. */
import { act, render } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import type { ComponentProps } from 'react';
import type { Node } from '@/types/bot';
import { CanvasContent } from '../canvas/canvas-content';
import { createCanvasOverviewStore } from '../canvas/canvas-overview-store';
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

it('переход full→overview→full сохраняет позиции, размеры и точки соединения без загрузки подробного медиа', () => {
  const props = properties();
  const view = render(<CanvasContent {...props} />);
  const path = connectionPath(view.container); expect(path).not.toBeNull();
  expect(view.container.querySelectorAll('img')).toHaveLength(1);
  view.rerender(<CanvasContent {...props} zoom={5} />);
  expect(view.container.querySelectorAll('[data-node-overview="true"]')).toHaveLength(2);
  expect(view.container.querySelectorAll('img')).toHaveLength(0);
  const wrapper = view.container.querySelector<HTMLElement>('[data-canvas-node-wrap="media-source"]')!;
  const card = wrapper.querySelector<HTMLElement>('[data-canvas-node]')!;
  expect([wrapper.style.left, wrapper.style.top, card.style.width, card.style.height]).toEqual(['20px', '40px', '320px', '280px']);
  expect(connectionPath(view.container)).toBe(path);
  view.rerender(<CanvasContent {...props} />);
  expect(view.container.querySelectorAll('[data-node-overview="true"]')).toHaveLength(0);
  expect(view.container.querySelectorAll('img')).toHaveLength(1);
  expect(connectionPath(view.container)).toBe(path);
  expect(props.nodeSizes.get('media-source')).toEqual({ width: 320, height: 280 });
  expect(props.onNodeMove).not.toHaveBeenCalled(); expect(props.onNodesUpdate).not.toHaveBeenCalled();
});

it('живой zoom меняет подробность до коммита React, сохраняя непосредственно нарисованную камеру', () => {
  const props = properties(); const store = createCanvasOverviewStore();
  const view = render(<div data-testid="root"><CanvasContent {...props} overviewStore={store} /></div>);
  const root = view.getByTestId('root'); const content = root.querySelector<HTMLElement>('[data-canvas-content]')!;
  const path = connectionPath(root);
  act(() => { paintEditorViewport(root, { x: 120, y: 80 }, 5, true); store.publishFrame(5); });
  expect(content.style.transform).toBe('translate(120px, 80px) scale(0.05) translateZ(0)');
  expect(root.querySelectorAll('[data-node-overview="true"]')).toHaveLength(2);
  expect(connectionPath(root)).toBe(path);
  act(() => { paintEditorViewport(root, { x: 120, y: 80 }, 100, true); store.publishFrame(100); });
  expect(content.style.transform).toBe('translate(120px, 80px) scale(1) translateZ(0)');
  expect(root.querySelectorAll('[data-node-overview="true"]')).toHaveLength(0);
  expect(root.querySelectorAll('img')).toHaveLength(1);
});

it('bootstrap с неизвестными размерами согласует карточки и линии без изменения измеренного кэша', () => {
  const props = { ...properties(), nodeSizes: new Map<string, { width: number; height: number }>() };
  const view = render(<CanvasContent {...props} initialOverview />);
  expect(view.container.querySelectorAll('[data-node-overview="true"]')).toHaveLength(2);
  expect(view.container.querySelectorAll('img')).toHaveLength(0);
  expect(connectionPath(view.container)).not.toBeNull();
  expect(connectionPath(view.container)).toMatch(/^M 340,140 C /);
  expect(connectionPath(view.container)).toMatch(/ 591,600$/);
  const card = view.container.querySelector<HTMLElement>('[data-canvas-node]')!;
  expect([card.style.width, card.style.height]).toEqual(['320px', '200px']);
  expect(props.nodeSizes.size).toBe(0);
});

it('выбранная нода сохраняет подробное содержимое при обзорном масштабе', () => {
  const props = properties();
  const view = render(<CanvasContent {...props} zoom={5} selectedNodeId="media-source" />);
  expect(view.container.querySelectorAll('img')).toHaveLength(1);
  expect(view.container.querySelectorAll('[data-node-overview="true"]')).toHaveLength(1);
  expect(view.container.querySelector('[data-canvas-node-wrap="media-source"] [data-node-overview]')).toBeNull();
  expect(connectionPath(view.container)).not.toBeNull();
});
