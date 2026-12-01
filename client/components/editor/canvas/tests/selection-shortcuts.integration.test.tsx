/** @fileoverview Настоящее рамочное выделение, клавиатурные команды и атомарная история удаления. */
import { act, renderHook } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import type { BotData } from '@shared/schema';
import { useBotEditor } from '../canvas/use-bot-editor';
import { useMarqueeSelection } from '../canvas/use-marquee-selection';
import { handleCanvasSelectionShortcut } from '../canvas/canvas-selection-shortcuts';
import { useEditorNodeDeletion } from '@/pages/editor/hooks/use-editor-node-deletion';

/** Неизменные полные данные проверяют отмену удаления вместе с привязками клавиатуры. */
const initial = { nodes: [
  { id: 'a', type: 'delay', position: { x: 0.25, y: 1.5 }, data: { buttons: [], delaySeconds: 2 } },
  { id: 'b', type: 'keyboard', position: { x: 80, y: 0 }, data: { buttons: [], keyboardLayout: [] } },
  { id: 'host', type: 'send_invoice', position: { x: 600, y: 600 },
    data: { buttons: [], keyboardNodeId: 'b', invoicePayload: 'keep-value', messageText: 'Сохранить' } },
] } as unknown as BotData;
/** Журнал позволяет отличить одну пользовательскую команду от цикла удаления. */
const log = vi.fn();

/** Соединяет публичные команды, используемые настоящим родителем и холстом. */
function useSelectionEditor() {
  const editor = useBotEditor(initial, '28/a');
  const selection = useMarqueeSelection();
  const deletion = useEditorNodeDeletion({ saveToHistory: editor.saveToHistory, updateNodes: editor.updateNodes,
    log, selectedId: editor.selectedNodeId, select: editor.setSelectedNodeId });
  /** Отдаёт событие тому же обработчику, который вызывается холстом. */
  const key = (event: KeyboardEvent) => handleCanvasSelectionShortcut(event, {
    selectedIds: selection.selectedNodeIds, selectedId: editor.selectedNodeId,
    copy: editor.copyToClipboard, removeMany: deletion.deleteNodes, clear: selection.clearSelection,
  });
  return { ...editor, selection, key, deletion };
}
afterEach(() => { localStorage.clear(); log.mockClear(); document.body.replaceChildren(); });

it('смена проекта или листа снимает выделение одинаковых идентификаторов и незавершённую рамку', () => {
  const { result, rerender } = renderHook(({ scope }) => useMarqueeSelection(scope), { initialProps: { scope: '28/a' } });
  act(() => { result.current.toggleNodeSelection('a'); result.current.startMarquee(0, 0); });
  rerender({ scope: '28/b' });
  expect(result.current.selectedNodeIds.size).toBe(0);
  expect(result.current.marqueeRect).toBeNull();
  act(() => result.current.toggleNodeSelection('a'));
  rerender({ scope: '29/b' });
  expect(result.current.selectedNodeIds.size).toBe(0);
});

it('одинаковый ID другого листа не наследует одиночное выделение при сохранении удалённой синхронизации', () => {
  const { result, rerender } = renderHook(({ scope }) => useBotEditor(initial, scope), { initialProps: { scope: '28/a' } });
  act(() => result.current.setSelectedNodeId('a'));
  rerender({ scope: '28/a' });
  expect(result.current.selectedNodeId).toBe('a');
  rerender({ scope: '28/b' });
  expect(result.current.selectedNodeId).toBeNull();
});

it('копирует реальное выделение рамкой, а не сохранённый одиночный узел, без дублирования', () => {
  const { result } = renderHook(useSelectionEditor);
  act(() => { result.current.setSelectedNodeId('host'); result.current.selection.startMarquee(-10, -10); });
  act(() => result.current.selection.updateMarquee(200, 200));
  act(() => result.current.selection.finishMarquee({ nodes: initial.nodes,
    nodeSizes: new Map(initial.nodes.map(node => [node.id, { width: 40, height: 40 }])),
    pan: { x: 0, y: 0 }, zoom: 100 }));
  const event = new KeyboardEvent('keydown', { key: 'с', code: 'KeyC', ctrlKey: true, cancelable: true });
  act(() => { expect(result.current.key(event)).toBe(true); });
  expect(event.defaultPrevented).toBe(true);
  expect(JSON.parse(localStorage.getItem('bot-clipboard')!).nodes.map((node: { id: string }) => node.id)).toEqual(['a', 'b']);
  expect(result.current.nodes).toEqual(initial.nodes);
  expect(result.current.canUndo).toBe(false);
});

it('удаляет всю Shift-группу атомарно, очищает клавиатуру и точно отменяет/повторяет за один шаг', () => {
  const { result } = renderHook(useSelectionEditor);
  act(() => { result.current.selection.toggleNodeSelection('a'); result.current.selection.toggleNodeSelection('b'); });
  act(() => { result.current.key(new KeyboardEvent('keydown', { key: 'Delete', cancelable: true })); });
  expect(result.current.nodes.map(node => node.id)).toEqual(['host']);
  expect(result.current.nodes[0].data.keyboardNodeId).toBeUndefined();
  expect(result.current.nodes[0].data.invoicePayload).toBe('keep-value');
  expect(result.current.selection.selectedNodeIds.size).toBe(0);
  expect(log).toHaveBeenCalledTimes(1);
  act(() => result.current.undo());
  expect(result.current.nodes).toEqual(initial.nodes);
  expect(result.current.canUndo).toBe(false);
  act(() => result.current.redo());
  expect(result.current.nodes.map(node => node.id)).toEqual(['host']);
  expect(initial.nodes[2].data.keyboardNodeId).toBe('b');
});

it.each(['input', 'textarea', 'select', 'div'])('оставляет Delete и копирование владельцу ввода %s', tag => {
  const { result } = renderHook(useSelectionEditor);
  act(() => result.current.setSelectedNodeId('a'));
  const target = document.body.appendChild(document.createElement(tag));
  if (tag === 'div') target.setAttribute('contenteditable', 'plaintext-only');
  const listener = (event: KeyboardEvent) => result.current.key(event);
  target.addEventListener('keydown', listener);
  for (const options of [{ key: 'Delete' }, { key: 'c', code: 'KeyC', ctrlKey: true }]) {
    const event = new KeyboardEvent('keydown', { ...options, cancelable: true });
    act(() => { target.dispatchEvent(event); });
    expect(event.defaultPrevented).toBe(false);
  }
  expect(result.current.nodes).toEqual(initial.nodes);
  expect(localStorage.getItem('bot-clipboard')).toBeNull();
});
