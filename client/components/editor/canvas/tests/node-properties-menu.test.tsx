/** @fileoverview Проверка передачи узла из контекстного меню в открытие его свойств. */
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { botDataSchema } from '@shared/schema';
import { CanvasContent } from '../canvas/canvas-content';
import { OverviewSizeObserver } from './node-overview-fixture';

afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

it('показывает действие, передаёт нужную ноду и закрывает меню', () => {
  vi.stubGlobal('ResizeObserver', OverviewSizeObserver);
  const { nodes } = botDataSchema.parse({ nodes: [{ id: 'properties-target', type: 'message',
    position: { x: 100, y: 100 }, data: { messageText: 'Настраиваемая нода' } }] });
  const open = vi.fn(); const edit = vi.fn();
  const view = render(<CanvasContent nodes={nodes} pan={{ x: 0, y: 0 }} zoom={100}
    panRef={{ current: { x: 0, y: 0 } }} zoomRef={{ current: 100 }}
    selectedNodeId={null} onNodeSelect={vi.fn()} onNodeEditProperties={open}
    onNodeDelete={edit} onNodeMove={edit} onNodesUpdate={edit} onSizeChange={edit}
    nodeSizes={new Map()} showPortals={false} projectId={28} />);
  fireEvent.contextMenu(view.container.querySelector('[data-canvas-node]')!, { clientX: 200, clientY: 200 });
  fireEvent.click(screen.getByRole('button', { name: 'Изменить свойства' }));
  expect(open).toHaveBeenCalledExactlyOnceWith('properties-target');
  expect(screen.queryByRole('button', { name: 'Изменить свойства' })).toBeNull();
  expect(edit).not.toHaveBeenCalled();
});
