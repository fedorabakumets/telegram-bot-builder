/** @fileoverview Прогрев не переносится между листами с одинаковыми ID и из глобального обзора. */
import { act, cleanup, render } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { CanvasContent } from '../canvas/canvas-content';
import { createCanvasSpatialStore } from '../canvas/canvas-spatial-store';
import { cullCanvasNodes } from '../canvas/cull-canvas-nodes';
import { overviewTestNode, OverviewSizeObserver } from './node-overview-fixture';

const media = vi.hoisted(() => vi.fn());
vi.mock('../canvas-node/image-attachment', async original => {
  const actual = await original<typeof import('../canvas-node/image-attachment')>();
  return { ...actual,
    /** Фиксирует каждый рендер настоящего медиа, включая промежуточный первый коммит. */
    ImageAttachment(props: Parameters<typeof actual.ImageAttachment>[0]) {
      media(props.node.id);
      return <actual.ImageAttachment {...props} />;
    },
  };
});

beforeEach(() => { media.mockClear(); vi.stubGlobal('ResizeObserver', OverviewSizeObserver); });
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

/** Создаёт реальную карточку с общей для повторного листа идентичностью ID.
 * @param x - Положение карточки.
 * @returns Стабильные свойства и управляемый пространственный канал.
 */
function fixture(x: number) {
  const nodes = [{ ...overviewTestNode(), id: 'reused', position: { x, y: 100 } }];
  const pan = { x: 0, y: 0 };
  const store = createCanvasSpatialStore({ width: 800, height: 600 });
  const stable = { nodes, pan, panRef: { current: pan }, zoomRef: { current: 100 }, selectedNodeId: null,
    onNodeSelect: vi.fn(), onNodeDelete: vi.fn(), onNodeMove: vi.fn(), onSizeChange: vi.fn(),
    nodeSizes: new Map([['reused', { width: 100, height: 100 }]]), showPortals: false, spatialStore: store };
  return { stable, store };
}

it('не монтирует старый тёплый ID ни на одном коммите нового проекта', () => {
  const { stable, store } = fixture(100);
  const view = render(<CanvasContent {...stable} projectId={28} zoom={100} />);
  act(() => store.publishFrame({ x: 0, y: -700 }, 100, 800, 600));
  expect(view.container.querySelector('img')).not.toBeNull();
  media.mockClear();
  view.rerender(<CanvasContent {...stable} projectId={29} zoom={100} />);
  expect(view.container.querySelector('img')).toBeNull();
  expect(media).not.toHaveBeenCalled();
});

it('показывает действительно видимую карточку при 1% и сохраняет её скрытый DOM после ухода с экрана', () => {
  const { stable, store } = fixture(5000);
  const view = render(<CanvasContent {...stable} projectId={28} zoom={1} />);
  act(() => store.publishFrame({ x: 0, y: 0 }, 1, 800, 600));
  expect(store.getSnapshot()?.has('reused')).toBe(true);
  const image = view.container.querySelector('img');
  expect(image).not.toBeNull();
  expect(view.container.querySelector('[data-canvas-rich-details]')).toHaveStyle({ display: 'contents' });
  act(() => store.publishFrame({ x: 0, y: 0 }, 100, 800, 600));
  view.rerender(<CanvasContent {...stable} projectId={28} zoom={100} />);
  cullCanvasNodes(view.container, { x: 0, y: 0 }, 100, stable.nodeSizes, new Set(), 'one', { width: 800, height: 600 });
  expect(view.container.querySelector('img')).toBe(image);
  expect(view.container.querySelector('[data-canvas-rich-details]')).toHaveStyle({ display: 'contents' });
  expect(view.container.querySelector('[data-canvas-node-wrap]')).toHaveAttribute('data-canvas-culled');
});
