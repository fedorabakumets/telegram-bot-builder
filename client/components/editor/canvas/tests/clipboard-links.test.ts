/** @fileoverview Проверяет сохранение связей настоящего редактора при копировании группы. */
import { act, renderHook } from '@testing-library/react';
import { afterEach, expect, it } from 'vitest';
import type { BotData } from '@shared/schema';
import { useBotEditor } from '../canvas/use-bot-editor';

/** Создаёт группу с обычными, условными и клавиатурными ссылками. */
function scenario(): BotData {
  return { nodes: [
    { id: 'a', type: 'condition', position: { x: 0, y: 0 }, data: {
      buttons: [{ id: 'button', target: 'b' }], branches: [{ id: 'branch', target: 'b', operator: 'else' }],
      autoTransitionTo: 'b', keyboardNodeId: 'b', sourceMessageNodeId: 'b', fallbackTarget: 'external',
    } },
    { id: 'b', type: 'delay', position: { x: 100, y: 200 }, data: { buttons: [], inputTargetNodeId: 'a' } },
  ] } as unknown as BotData;
}

afterEach(() => localStorage.clear());

it('одиночная копия переносит самоссылку на себя и сохраняет внешнюю связь', () => {
  const data = scenario();
  data.nodes[0].data.autoTransitionTo = 'a';
  const { result } = renderHook(() => useBotEditor(data));
  act(() => result.current.duplicateNode('a', { x: 123, y: 456 }));
  const copied = result.current.nodes[2];
  expect(copied.data.autoTransitionTo).toBe(copied.id);
  expect(copied.data.buttons[0].target).toBe('b');
  expect(copied.position).toEqual({ x: 123, y: 456 });
  act(() => result.current.undo());
  expect(result.current.nodes).toEqual(data.nodes);
});

it('пустой буфер не создаёт мнимое действие истории', () => {
  localStorage.setItem('bot-clipboard', JSON.stringify({ nodes: [], timestamp: Date.now() }));
  const { result } = renderHook(() => useBotEditor(scenario()));
  act(() => { expect(result.current.pasteFromClipboard()).toBe(false); });
  expect(result.current.canUndo).toBe(false);
  expect(result.current.nodes).toEqual(scenario().nodes);
});

it('дублирует внутренние связи группы на новые идентификаторы без изменения оригиналов', () => {
  const { result } = renderHook(() => useBotEditor(scenario()));
  act(() => result.current.duplicateNodes(['a', 'b']));
  const [original, , first, second] = result.current.nodes;
  expect(first.id).not.toBe('a');
  expect(second.id).not.toBe('b');
  expect(first.data).toMatchObject({ autoTransitionTo: second.id, keyboardNodeId: second.id,
    sourceMessageNodeId: second.id, branches: [{ target: second.id }], buttons: [{ target: second.id }],
    fallbackTarget: 'external' });
  expect(second.data.inputTargetNodeId).toBe(first.id);
  expect(original.data).toEqual(scenario().nodes[0].data);
  const copied = result.current.nodes;
  act(() => result.current.undo());
  expect(result.current.nodes).toEqual(scenario().nodes);
  act(() => result.current.redo());
  expect(result.current.nodes).toEqual(copied);
});

it('вставляет межпроектную группу с внутренними связями и относительными координатами', () => {
  const source = renderHook(() => useBotEditor(scenario()));
  act(() => source.result.current.copyToClipboard(['a', 'b']));
  const target = renderHook(() => useBotEditor({ nodes: [] }));
  act(() => { expect(target.result.current.pasteFromClipboard(500, 600)).toBe(true); });
  const [first, second] = target.result.current.nodes;
  expect(first.data.autoTransitionTo).toBe(second.id);
  expect(first.data.branches?.[0].target).toBe(second.id);
  expect(second.data.inputTargetNodeId).toBe(first.id);
  expect(first.position).toEqual({ x: 450, y: 500 });
  expect(second.position).toEqual({ x: 550, y: 700 });
  expect(source.result.current.nodes).toEqual(scenario().nodes);
  const pasted = target.result.current.nodes;
  act(() => target.result.current.undo());
  expect(target.result.current.nodes).toEqual([]);
  act(() => target.result.current.redo());
  expect(target.result.current.nodes).toEqual(pasted);
});
