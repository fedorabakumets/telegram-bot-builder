/** @fileoverview Регрессии сохранности содержимого узлов при удалении, отмене и смене области истории. */
import { act, renderHook } from '@testing-library/react';
import { expect, it } from 'vitest';
import type { BotData } from '@shared/schema';
import { useBotEditor } from '../canvas/use-bot-editor';

/**
 * Создаёт сценарий с дробной геометрией, медиа и клавиатурой для проверки полного снимка.
 * @returns Независимые исходные данные.
 */
function scenario(): BotData {
  return { nodes: [
    { id: 'media', type: 'message', position: { x: 120.25, y: 310.75 },
      data: { messageText: 'Содержимое', imageUrl: '/uploads/example.jpg',
        buttons: [{ id: 'button', text: 'Продолжить', action: 'goto', target: 'next' }],
        keyboardType: 'inline' } },
    { id: 'next', type: 'delay', position: { x: -18.5, y: 440.125 }, data: { buttons: [], delay: 7 } },
  ] } as unknown as BotData;
}

it('удаление и несколько undo/redo сохраняют все поля и не мутируют исходный сценарий', () => {
  const source = scenario();
  const original = structuredClone(source);
  const { result } = renderHook(() => useBotEditor(source, 'project-28/sheet-a'));
  act(() => result.current.saveToHistory());
  act(() => result.current.deleteNode('media'));
  expect(result.current.nodes).toEqual([original.nodes[1]]);
  for (let cycle = 0; cycle < 3; cycle++) {
    act(() => result.current.undo());
    expect(result.current.nodes).toEqual(original.nodes);
    act(() => result.current.redo());
    expect(result.current.nodes).toEqual([original.nodes[1]]);
  }
  expect(source).toEqual(original);
});

it('история предыдущего листа недоступна после смены области проекта и листа', () => {
  const source = scenario();
  const { result, rerender } = renderHook(({ scope }) => useBotEditor(source, scope),
    { initialProps: { scope: 'project-28/sheet-a' } });
  act(() => result.current.saveToHistory());
  act(() => result.current.updateNode('media', { position: { x: 900.5, y: 40.25 } }));
  act(() => result.current.undo());
  expect(result.current.canRedo).toBe(true);
  rerender({ scope: 'project-28/sheet-b' });
  expect(result.current.canUndo).toBe(false);
  expect(result.current.canRedo).toBe(false);
  act(() => { result.current.redo(); result.current.undo(); });
  expect(result.current.nodes).toEqual(source.nodes);
});
