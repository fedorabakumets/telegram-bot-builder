/** @fileoverview Независимые регрессии повторного zoom с настоящими media/keyboard, портами и историей. */
import { act } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { zoomWarmRichFixture } from './zoom-warm-rich-fixture';
import { cleanupMobileViewport, installMobileFrames } from './mobile-viewport-fixture';
import { OverviewSizeObserver } from './node-overview-fixture';

beforeEach(() => { installMobileFrames(); OverviewSizeObserver.instances = []; vi.stubGlobal('ResizeObserver', OverviewSizeObserver); });
afterEach(cleanupMobileViewport);

it('три перехода33→6→33 сохраняют прогретые media и OutputPort, anchor, данные и ветку redo', () => {
  const view = zoomWarmRichFixture();
  const image = view.container.querySelector('img')!;
  const richChild = view.container.querySelector('[data-canvas-rich-details]')!.firstElementChild!;
  const port = view.container.querySelector('[data-button-id="next"]')!;
  expect(image).not.toBeNull(); expect(port).not.toBeNull();
  act(() => view.latest().editor.saveToHistory());
  act(() => view.latest().editor.updateNode('media', { position: { x: 200.25, y: 120.5 } }));
  act(() => view.latest().editor.undo());
  expect(view.latest().editor.canRedo).toBe(true);
  const before = structuredClone(view.latest().editor.nodes);
  const paths = [...view.container.querySelectorAll('[data-canvas-edge-path]')].map(edge => edge.getAttribute('data-canvas-edge-path'));
  expect(paths.length).toBeGreaterThan(0);
  const beforeCamera = view.latest().camera;
  const point = { x: (160 - beforeCamera.panRef.current.x) / .33, y: (160 - beforeCamera.panRef.current.y) / .33 };
  for (let cycle = 0; cycle < 3; cycle++) {
    view.wheelTo(6);
    expect(view.container.querySelector('img')).toBe(image);
    expect(image.isConnected).toBe(true);
    expect(richChild.isConnected).toBe(true);
    expect(view.container.querySelector('[data-button-id="next"]')).toBe(port);
    expect([...view.container.querySelectorAll('[data-canvas-edge-path]')].map(edge => edge.getAttribute('data-canvas-edge-path'))).toEqual(paths);
    expect(image.closest('[data-canvas-rich-details]')?.getAttribute('style')).not.toContain('display: none');
    view.wheelTo(33);
    expect(view.container.querySelector('img')).toBe(image);
    expect(view.container.querySelector('[data-button-id="next"]')).toBe(port);
  }
  const camera = view.latest().camera;
  expect(point.x * camera.zoomRef.current / 100 + camera.panRef.current.x).toBeCloseTo(160, 5);
  expect(point.y * camera.zoomRef.current / 100 + camera.panRef.current.y).toBeCloseTo(160, 5);
  expect(view.latest().editor.nodes).toEqual(before);
  expect(view.latest().editor.canRedo).toBe(true);
  expect(view.original.nodes[0].position).toEqual({ x: 120.25, y: 120.5 });
});

it('холодный небольшой лист на6% сразу показывает все6карточек с текстом, изображениями и клавиатурами', () => {
  const view = zoomWarmRichFixture(6, 6);
  const glyph = view.container.querySelector('[data-canvas-overview-preview]')!.firstElementChild!;
  expect(glyph.isConnected).toBe(true);
  expect(view.container.querySelectorAll('[data-canvas-rich-details]')).toHaveLength(6);
  expect(view.spatialStore.getVisibleSnapshot()?.size).toBe(6);
  for (const wrapper of view.container.querySelectorAll<HTMLElement>('[data-canvas-rich-details]')) {
    expect(wrapper.style.display).not.toBe('none');
    expect(wrapper.closest('[data-canvas-node]')).not.toHaveAttribute('data-node-overview', 'true');
  }
  expect(view.container.querySelectorAll('img')).toHaveLength(3);
  expect(view.container.querySelector('[data-button-id="next"]')).not.toBeNull();
  expect(view.container.textContent).toContain('Изображение и видео');
  view.wheelTo(33);
  expect(glyph.isConnected).toBe(true);
  expect(view.container.querySelector('[data-canvas-overview-preview]')!.firstElementChild).toBe(glyph);
  expect(view.container.querySelector('img')).not.toBeNull();
  expect(view.container.querySelector('[data-button-id="next"]')).not.toBeNull();
});

it('удаление и новый scope очищают скрытый прогрев; старые измерения не возвращают удалённые DOM и связи', () => {
  const view = zoomWarmRichFixture();
  const staleObservers = [...OverviewSizeObserver.instances];
  view.wheelTo(6);
  act(() => view.latest().editor.saveToHistory());
  act(() => view.latest().editor.deleteNode('keyboard'));
  expect(view.container.querySelector('[data-canvas-node-wrap="keyboard"]')).toBeNull();
  expect(view.spatialStore.getSnapshot()?.has('keyboard')).toBe(false);
  view.switchScope();
  act(() => staleObservers.forEach(observer => { if (observer.target) observer.measure(999, 888); }));
  expect(view.container.querySelector('[data-button-id="next"]')).toBeNull();
  expect(view.container.querySelector('[data-canvas-edge-path]')).toBeNull();
  expect(view.spatialStore.getSnapshot()).toEqual(new Set(['media']));
  expect(view.latest().editor.canUndo).toBe(false);
  expect(view.latest().editor.canRedo).toBe(false);
});
