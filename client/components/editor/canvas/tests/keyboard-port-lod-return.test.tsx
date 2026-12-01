/** @fileoverview Видимая клавиатура сохраняет точные порты при масштабе6%; offscreen скрывается независимо от масштаба. */
import { cleanup } from '@testing-library/react';
import type { ComponentProps } from 'react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
const graphRenders = vi.hoisted(() => vi.fn());
vi.mock('../canvas-node/connections-layer', async () => {
  const actual = await vi.importActual<typeof import('../canvas-node/connections-layer')>('../canvas-node/connections-layer');
  const { memo } = await import('react');
  /** Сохраняет мемоизацию настоящего слоя и записывает только его изменившиеся входные свойства.
   * @param props - Неизменённые свойства настоящего слоя связей.
   * @returns Настоящий SVG-граф без подмены путей и обработки наведения.
   */
  const ObservedConnections = memo((props: ComponentProps<typeof actual.ConnectionsLayer>) => {
    graphRenders(props.buttonPortYOffsets);
    return <actual.ConnectionsLayer {...props} />;
  });
  return { ...actual, ConnectionsLayer: ObservedConnections };
});
import { keyboardPortLodFixture } from './keyboard-port-lod-fixture';
import { OverviewSizeObserver } from './node-overview-fixture';
import { buttonPortKey } from '../canvas-node/button-port-key';

beforeEach(() => {
  graphRenders.mockClear(); OverviewSizeObserver.instances = [];
  vi.stubGlobal('ResizeObserver', OverviewSizeObserver);
});
afterEach(() => { cleanup(); vi.restoreAllMocks(); vi.unstubAllGlobals(); });

it('сохраняет видимые порты, DOM и снимок геометрии при масштабировании6↔100%', () => {
  const view = keyboardPortLodFixture();
  const initialRenders = graphRenders.mock.calls.length;
  const offsets = graphRenders.mock.lastCall?.[0] as Map<string, { x: number; y: number }>;
  expect(offsets.get(buttonPortKey('keyboard', 'next'))).toEqual({ x: 278.25, y: 142.5 });
  const originalPath = view.originalPath();
  for (let index = 0; index < 3; index++) {
    const oldPort = view.card().querySelector<HTMLElement>('[data-button-id="next"]');
    view.overview(6);
    expect(view.card()).not.toHaveAttribute('data-node-overview', 'true');
    expect(view.card().querySelector('[data-button-id="next"]')).toBe(oldPort);
    expect(oldPort?.isConnected).toBe(true);
    expect(oldPort?.closest<HTMLElement>('[data-canvas-rich-details]')?.style.display).not.toBe('none');
    expect(oldPort?.offsetWidth).toBe(16);
    view.overview(100);
    expect(view.card()).not.toHaveAttribute('data-node-overview', 'true');
    expect(view.card().querySelector('[data-button-id="next"]')).not.toBeNull();
    expect(view.card().querySelector('[data-button-id="next"]')).toBe(oldPort);
    view.resizePort();
  }
  /** Пересечение прежнего LOD-порога не должно менять карту одинаковых видимых портов. */
  expect(graphRenders.mock.calls.slice(initialRenders).every(([snapshot]) => snapshot === offsets)).toBe(true);
  expect(graphRenders.mock.lastCall?.[0]).toBe(offsets);
  expect(view.originalPath()).toBe(originalPath);
  expect(JSON.stringify(view.nodes)).toBe(view.original);
  expect(JSON.stringify([...view.sizes])).toBe(view.originalSizes);
  expect(view.edit).not.toHaveBeenCalled();
});

it('после изменения layout скрытой клавиатуры возвращает точный порт6% ровно одним новым снимком', () => {
  const view = keyboardPortLodFixture();
  const oldOffsets = graphRenders.mock.lastCall?.[0];
  const before = graphRenders.mock.calls.length;
  view.overview(6);
  expect(view.card()).not.toHaveAttribute('data-node-overview', 'true');
  view.camera(-10000);
  expect(view.wrapper()).toHaveAttribute('data-canvas-culled');
  expect(view.card()).not.toHaveAttribute('data-node-overview', 'true');
  view.setPortLayout(300.5, 205.25);
  view.camera(0);
  view.resizePort();
  view.overview(100);
  const offsets = graphRenders.mock.lastCall?.[0] as Map<string, { x: number; y: number }>;
  expect(offsets).not.toBe(oldOffsets);
  /** Новый layout создаёт ровно один новый снимок независимо от перерисовок режима overview. */
  const snapshots = graphRenders.mock.calls.slice(before).map(([snapshot]) => snapshot);
  expect(new Set(snapshots.filter(snapshot => snapshot !== oldOffsets))).toEqual(new Set([offsets]));
  expect(snapshots.filter((snapshot, index) => snapshot !== (index ? snapshots[index - 1] : oldOffsets))).toEqual([offsets]);
  expect(offsets.get(buttonPortKey('keyboard', 'next'))).toEqual({ x: 318.5, y: 207.25 });
  const coordinates = view.originalPath().match(/[-+]?(?:\d*\.)?\d+(?:e[-+]?\d+)?/gi)!.map(Number);
  expect(coordinates.slice(0, 2)).toEqual([438.5, 327.25]);
  expect(JSON.stringify(view.nodes)).toBe(view.original);
  expect(view.edit).not.toHaveBeenCalled();
});
