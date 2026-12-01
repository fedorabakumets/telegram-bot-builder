/** @fileoverview Возврат настоящей клавиатуры из overview не инвалидирует весь граф при прежних координатах порта. */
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

it('не создаёт новый снимок портов и не рендерит весь ConnectionsLayer при одинаковом layout после возврата', () => {
  const view = keyboardPortLodFixture();
  const initialRenders = graphRenders.mock.calls.length;
  const offsets = graphRenders.mock.lastCall?.[0] as Map<string, { x: number; y: number }>;
  expect(offsets.get(buttonPortKey('keyboard', 'next'))).toEqual({ x: 276.25, y: 148.5 });
  const originalPath = view.originalPath();
  for (let index = 0; index < 3; index++) {
    view.camera(-10000);
    expect(view.card()).toHaveAttribute('data-node-overview', 'true');
    expect(view.card().querySelector('[data-button-id="next"]')).toBeNull();
    view.camera(0);
    expect(view.card()).not.toHaveAttribute('data-node-overview', 'true');
    expect(view.card().querySelector('[data-button-id="next"]')).not.toBeNull();
  }
  expect(graphRenders.mock.calls.length).toBe(initialRenders);
  expect(graphRenders.mock.lastCall?.[0]).toBe(offsets);
  expect(view.originalPath()).toBe(originalPath);
  expect(JSON.stringify(view.nodes)).toBe(view.original);
  expect(JSON.stringify([...view.sizes])).toBe(view.originalSizes);
  expect(view.edit).not.toHaveBeenCalled();
});

it('при действительно изменившемся layout обновляет карту и точный начальный порт SVG-связи', () => {
  const view = keyboardPortLodFixture();
  const before = graphRenders.mock.calls.length;
  const oldOffsets = graphRenders.mock.lastCall?.[0];
  view.camera(-10000);
  view.setPortLayout(300.5, 205.25);
  view.camera(0);
  expect(graphRenders.mock.calls.length).toBe(before + 1);
  const offsets = graphRenders.mock.lastCall?.[0] as Map<string, { x: number; y: number }>;
  expect(offsets).not.toBe(oldOffsets);
  expect(offsets.get(buttonPortKey('keyboard', 'next'))).toEqual({ x: 316.5, y: 213.25 });
  const coordinates = view.originalPath().match(/[-+]?(?:\d*\.)?\d+(?:e[-+]?\d+)?/gi)!.map(Number);
  expect(coordinates.slice(0, 2)).toEqual([436.5, 333.25]);
  expect(JSON.stringify(view.nodes)).toBe(view.original);
  expect(view.edit).not.toHaveBeenCalled();
});
