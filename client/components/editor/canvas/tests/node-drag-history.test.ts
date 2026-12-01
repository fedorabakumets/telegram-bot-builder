/** @fileoverview Регрессии настоящей истории редактора после одного или группового перемещения узлов. */
import { act, renderHook } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import type { BotData, Node } from '@shared/schema';
import { useBotEditor } from '../canvas/use-bot-editor';
import { useNodeDragPreview } from '../canvas/use-node-drag-preview';

/**
 * Создаёт небольшой сценарий с двумя независимо перемещаемыми узлами.
 * @returns Исходный сценарий для реального хука истории.
 */
function initialData(): BotData {
  return { nodes: [
    { id: 'first', type: 'delay', position: { x: 20, y: 40 }, data: { buttons: [] } },
    { id: 'second', type: 'delay', position: { x: 80, y: 100 }, data: { buttons: [] } },
  ] } as unknown as BotData;
}
afterEach(() => { vi.useRealTimers(); });

/**
 * Соединяет действующую историю и локальный предпросмотр теми же командами, что и редактор.
 * @returns Настоящие команды редактора и текущего жеста.
 */
function useDragEditor() {
  const editor = useBotEditor(initialData(), 'project-28/sheet-a');
  const drag = useNodeDragPreview({ scopeKey: 'project-28/sheet-a', nodes: editor.nodes,
    onNodeMove: (id, position) => editor.updateNode(id, { position }), onNodeMoveStart: editor.saveToHistory,
  });
  return { ...editor, drag };
}

it('отменяет и повторяет один завершённый drag с сохранением окончательной позиции', () => {
  vi.useFakeTimers();
  const { result } = renderHook(() => useBotEditor(initialData()));
  act(() => result.current.saveToHistory());
  act(() => result.current.updateNode('first', { position: { x: 180, y: 220 } }));
  expect(result.current.nodes.map(node => node.position)).toEqual([{ x: 180, y: 220 }, { x: 80, y: 100 }]);
  act(() => result.current.undo());
  expect(result.current.nodes.map(node => node.position)).toEqual([{ x: 20, y: 40 }, { x: 80, y: 100 }]);
  act(() => { vi.advanceTimersByTime(101); result.current.redo(); });
  expect(result.current.nodes.map(node => node.position)).toEqual([{ x: 180, y: 220 }, { x: 80, y: 100 }]);
});

it('отменяет и повторяет завершённое групповое перемещение за один шаг', () => {
  vi.useFakeTimers();
  const { result } = renderHook(() => useBotEditor(initialData()));
  const moved = result.current.nodes.map(node => ({ ...node,
    position: { x: node.position.x + 120, y: node.position.y + 60 },
  })) as Node[];
  act(() => result.current.saveToHistory());
  act(() => result.current.updateNodes(moved));
  act(() => result.current.undo());
  expect(result.current.nodes.map(node => node.position)).toEqual(initialData().nodes.map(node => node.position));
  act(() => { vi.advanceTimersByTime(101); result.current.redo(); });
  expect(result.current.nodes.map(node => node.position)).toEqual(moved.map(node => node.position));
});

it.each(['cancel', 'noop'])('не теряет ветку redo после drag без фиксации: %s', outcome => {
  const { result } = renderHook(useDragEditor);
  act(() => result.current.saveToHistory());
  act(() => result.current.updateNode('first', { position: { x: 180, y: 220 } }));
  act(() => result.current.undo());
  expect(result.current.canRedo).toBe(true);
  act(() => { result.current.drag.start('first'); result.current.drag.move('first', { x: 400, y: 400 }); });
  act(() => {
    if (outcome === 'cancel') result.current.drag.cancel('first');
    else { result.current.drag.move('first', { x: 20, y: 40 }); result.current.drag.end('first'); }
  });
  expect(result.current.canRedo).toBe(true);
  act(() => result.current.redo());
  expect(result.current.nodes[0].position).toEqual({ x: 180, y: 220 });
});
