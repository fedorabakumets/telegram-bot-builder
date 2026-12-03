/** @fileoverview Добавление нескольких операций из палитры с учётом камеры и размеров узлов. */
import { act, renderHook } from '@testing-library/react';
import { expect, it } from 'vitest';
import { nodeSchema } from '@shared/schema/tables/node-schema';
import { useBotEditor } from '../canvas/canvas/use-bot-editor';
import { DEFAULT_NODE_SIZE } from '../canvas/canvas/canvas-overview-geometry';
import { placeCollectionNode } from './canvas-placement';
import { collectionPlacementViewport, revealPlacementDelta } from './canvas-placement-viewport';

it('добавляет четыре операции подряд в одном кадре без наложений и сохраняет положение ручной ноды', () => {
  const base = nodeSchema.parse({ id: 'existing', type: 'http_request', position: { x: 700, y: 300 }, data: {} });
  const { result } = renderHook(() => useBotEditor({ nodes: [base] }));
  const view = { left: 600, top: 200, right: 1800, bottom: 1150 };
  const sizes = new Map([[base.id, {width: 550, height: 330}]]);
  act(() => {
    for (let i = 0; i < 4; i++) result.current.addNode({ ...base, id: 'api_' + i }, existing => placeCollectionNode(existing, sizes, view));
  });
  const nodes = result.current.nodes;
  expect(nodes).toHaveLength(5);
  expect(nodes[0].position).toEqual(base.position);
  for (let i = 1; i < nodes.length; i++) {
    const node = nodes[i];
    expect(revealPlacementDelta(node.position, view)).toEqual({ x: 0, y: 0 });
    for (const other of nodes.slice(0, i)) {
      const { width, height } = sizes.get(other.id) ?? DEFAULT_NODE_SIZE;
      expect(node.position.x >= other.position.x + width || node.position.x + DEFAULT_NODE_SIZE.width <= other.position.x
        || node.position.y >= other.position.y + height || node.position.y + DEFAULT_NODE_SIZE.height <= other.position.y).toBe(true);
    }
  }
  act(() => result.current.addNode({ ...base, id: 'manual' }));
  expect(result.current.nodes[5].position).toEqual(base.position);
});

it('учитывает открытые панели, смещение и масштаб при выборе видимой части холста', () => {
  const viewport = document.createElement('div'), root = document.createElement('div'), layer = document.createElement('div');
  const palette = document.createElement('aside');
  palette.setAttribute('data-node-palette', ''); layer.setAttribute('data-canvas-content', '');
  layer.style.transform = 'translate(-100px, -200px) scale(2)';
  viewport.getBoundingClientRect = () => new DOMRect(30, 50, 900, 600);
  palette.getBoundingClientRect = () => new DOMRect(30, 50, 320, 570);
  viewport.append(root); root.append(layer); document.body.append(viewport, palette);
  try {
    expect(collectionPlacementViewport(root)).toEqual({ left: 210, top: 100, right: 500, bottom: 400 });
  } finally { viewport.remove(); palette.remove(); }
});

it('на заполненном холсте выбирает свободное место и смещает камеру ровно до новой карточки', () => {
  const view = { left: -900, top: -700, right: -580, bottom: -500 };
  const position = placeCollectionNode([{ id: 'full', position: {x: view.left, y: view.top} }], new Map(), view);
  expect(position.x >= view.right + 24 || position.x + DEFAULT_NODE_SIZE.width <= view.left - 24
    || position.y >= view.bottom + 24 || position.y + DEFAULT_NODE_SIZE.height <= view.top - 24).toBe(true);
  const delta = revealPlacementDelta(position, view);
  expect({ x: position.x + delta.x, y: position.y + delta.y }).toEqual({ x: view.left, y: view.top });
});
