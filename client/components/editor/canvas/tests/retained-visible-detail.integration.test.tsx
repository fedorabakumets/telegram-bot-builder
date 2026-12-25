/** @fileoverview Отдельное покрытие видимых rich-карточек и удерживаемого DOM насыщенного листа. */
import { cleanup } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { retainedVisibleDetailFixture } from './retained-visible-detail-fixture';
import { OverviewSizeObserver } from './node-overview-fixture';
import { CANVAS_CULLED_ATTR } from '../canvas/cull-canvas-nodes';

beforeEach(() => { OverviewSizeObserver.instances = []; vi.stubGlobal('ResizeObserver', OverviewSizeObserver); });
afterEach(() => { cleanup(); vi.restoreAllMocks(); vi.unstubAllGlobals(); });

describe('Прогретый лист с 124 карточками', () => {
  /** Начальная отрисовка всех карточек одинакова для проверок панорамирования и масштаба. */
  let view: ReturnType<typeof retainedVisibleDetailFixture>;
  beforeEach(() => { view = retainedVisibleDetailFixture(); });

  it('удерживает124полных rich DOM без смены LOD; заэкранные оболочки скрывает настоящий внешний куллинг', () => {
    expect(view.container.querySelectorAll('[data-canvas-rich-details]')).toHaveLength(124);
    const distantImage = view.node(100).querySelector('img')!;
    const distantPort = view.node(100).querySelector('[data-button-id="button-100"]')!;
    const original = structuredClone(view.currentNodes());
    view.camera(0);
    for (let cycle = 0; cycle < 3; cycle++) {
      const details = view.container.querySelectorAll<HTMLElement>('[data-canvas-rich-details]');
      expect(details).toHaveLength(124);
      expect(view.spatialStore.getSnapshot()?.size).toBe(124);
      expect(view.spatialStore.getVisibleSnapshot()?.has('warm-100')).toBe(false);
      const visible = [...details].filter(element => !element.closest(`[${CANVAS_CULLED_ATTR}]`));
      expect(visible.length).toBeGreaterThan(0); expect(visible.length).toBeLessThan(12);
      expect(view.rich(100).style.display).not.toBe('none');
      expect(view.node(100).querySelector('[data-canvas-node]')).not.toHaveAttribute('data-node-overview', 'true');
      expect(view.node(100)).toHaveAttribute(CANVAS_CULLED_ATTR);
      expect(distantImage.isConnected).toBe(true); expect(distantPort.isConnected).toBe(true);
      view.camera(0, 6);
      expect(view.spatialStore.getVisibleSnapshot()!.size).toBeGreaterThan(0);
      expect(view.spatialStore.getVisibleSnapshot()!.size).toBeLessThan(28);
      expect(view.rich(0).style.display).not.toBe('none');
      expect(view.node(0).querySelector('[data-canvas-node]')).not.toHaveAttribute('data-node-overview', 'true');
      expect(view.rich(100).style.display).not.toBe('none');
      expect(view.node(100)).toHaveAttribute(CANVAS_CULLED_ATTR);
      expect(view.node(0)).not.toHaveAttribute(CANVAS_CULLED_ATTR);
      view.camera(0, 33);
    }
    expect(view.currentNodes()).toEqual(original);
    expect(view.edit).not.toHaveBeenCalled();
  });

  it('pan к удержанной карточке открывает те же image и port без дублирования; удаление и новый scope очищают прогрев', () => {
    const image = view.node(100).querySelector('img')!;
    const port = view.node(100).querySelector('[data-button-id="button-100"]')!;
    view.camera(0);
    expect(view.node(100)).toHaveAttribute(CANVAS_CULLED_ATTR);
    view.camera(-(120.5 + 100 * 800) * .33);
    expect(view.spatialStore.getVisibleSnapshot()?.has('warm-100')).toBe(true);
    expect(view.rich(100).style.display).not.toBe('none');
    expect(view.node(100)).not.toHaveAttribute(CANVAS_CULLED_ATTR);
    expect(view.node(100).querySelector('img')).toBe(image);
    expect(view.node(100).querySelector('[data-button-id="button-100"]')).toBe(port);
    expect(view.node(100).querySelectorAll('img')).toHaveLength(1);
    expect(view.container.querySelectorAll('[data-canvas-rich-details]')).toHaveLength(124);
    view.remove(100);
    expect(view.node(100)).toBeNull();
    expect(view.spatialStore.getSnapshot()?.has('warm-100')).toBe(false);
    view.camera(0, 6);
    view.switchScope();
    expect(view.spatialStore.getSnapshot()!.size).toBeGreaterThan(0);
    expect(view.spatialStore.getSnapshot()!.size).toBeLessThan(28);
    expect(view.rich(100)).toBeNull();
    expect(image.isConnected).toBe(false); expect(port.isConnected).toBe(false);
    expect(view.currentNodes()).toEqual(view.original.nodes.filter(node => node.id !== 'warm-100'));
    expect(view.edit).not.toHaveBeenCalled();
  });
});

it('холодный большой лист на6% раскрывает только viewport-карточки без видимых glyph и гидратации удалённых media', () => {
  const view = retainedVisibleDetailFixture(true);
  const visible = view.spatialStore.getVisibleSnapshot()!;
  expect(visible.size).toBeGreaterThan(0); expect(visible.size).toBeLessThan(28);
  for (const id of visible) {
    const node = view.container.querySelector(`[data-canvas-node-wrap="${id}"]`)!;
    expect(node.querySelector('[data-canvas-node]')).not.toHaveAttribute('data-node-overview', 'true');
    expect(node.querySelector('[data-canvas-rich-details]')).not.toHaveStyle({ display: 'none' });
    expect(node.querySelector('[data-canvas-overview-preview]')).toHaveStyle({ display: 'none' });
    expect(node.querySelector('img')).not.toBeNull();
  }
  expect(view.rich(100)).toBeNull();
  expect(view.node(100).querySelector('img')).toBeNull();
  expect(view.currentNodes()).toEqual(view.original.nodes);
});
