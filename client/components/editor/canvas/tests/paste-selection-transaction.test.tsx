/** @fileoverview Выделение точной транзакции вставки и доступность инструмента рамки. */
import { act, fireEvent, render, renderHook } from '@testing-library/react';
import { afterEach, expect, it } from 'vitest';
import type { BotData } from '@shared/schema';
import { useBotEditor } from '../canvas/use-bot-editor';
import { useMarqueeSelection } from '../canvas/use-marquee-selection';
import { useCanvasPaste } from '../canvas/use-canvas-paste';
import { handleCanvasSelectionShortcut } from '../canvas/canvas-selection-shortcuts';
import { MarqueeSelectButton } from '../canvas/marquee-select-button';
import { useEditorNodeDeletion } from '@/pages/editor/hooks/use-editor-node-deletion';

/** Исходные узлы должны пережить удаление вставленной группы. */
const initial = { nodes: ['a', 'b'].map((id, index) => ({ id, type: 'delay',
  position: { x: index * 100, y: 0 }, data: { buttons: [] } })) } as unknown as BotData;
/** Подключает те же команды и точный результат вставки, что настоящий Canvas. */
function useClipboardEditor() {
  const editor = useBotEditor(initial, '28/a');
  const selection = useMarqueeSelection('28/a');
  const deletion = useEditorNodeDeletion({ saveToHistory: editor.saveToHistory, updateNodes: editor.updateNodes,
    log: () => {}, selectedId: editor.selectedNodeId, select: editor.setSelectedNodeId });
  const paste = useCanvasPaste(editor.pasteFromClipboard, selection.clearSelection, selection.setSelectedNodeIds);
  /** Клавиатурная копия читает текущее групповое выделение, а не старый буфер. */
  const copy = () => handleCanvasSelectionShortcut(new KeyboardEvent('keydown', { key: 'c', ctrlKey: true }), {
    selectedIds: selection.selectedNodeIds, selectedId: editor.selectedNodeId,
    copy: editor.copyToClipboard, clear: selection.clearSelection,
  });
  return { ...editor, selection, paste, copy, deletion };
}
afterEach(() => localStorage.clear());

it('после вставки копирует и удаляет только новую группу, не исходное выделение', () => {
  const { result } = renderHook(useClipboardEditor);
  act(() => result.current.selection.setSelectedNodeIds(new Set(['a', 'b'])));
  act(() => result.current.copy());
  act(() => result.current.paste(500, 500));
  const inserted = result.current.nodes.slice(2).map(node => node.id);
  expect([...result.current.selection.selectedNodeIds]).toEqual(inserted);
  act(() => result.current.copy());
  expect(JSON.parse(localStorage.getItem('bot-clipboard')!).nodes.map((node: { id: string }) => node.id)).toEqual(inserted);
  act(() => {
    result.current.deletion.deleteNodes([...result.current.selection.selectedNodeIds]);
  });
  expect(result.current.nodes).toEqual(initial.nodes);
});

it('M переключает настоящий инструмент и aria-pressed, не срабатывая внутри формы', () => {
  const { result } = renderHook(() => useMarqueeSelection());
  const view = render(<MarqueeSelectButton active={false} onToggle={result.current.toggleTool} />);
  const commands = { selectedIds: new Set<string>(), clear: result.current.clearSelection,
    toggleMarquee: result.current.toggleTool };
  act(() => { handleCanvasSelectionShortcut(new KeyboardEvent('keydown', { key: 'ь', code: 'KeyM' }), commands); });
  expect(result.current.tool).toBe('marquee');
  view.rerender(<MarqueeSelectButton active={result.current.tool === 'marquee'} onToggle={result.current.toggleTool} />);
  expect(view.getByRole('button')).toHaveAttribute('aria-pressed', 'true');
  const input = document.body.appendChild(document.createElement('input'));
  input.addEventListener('keydown', event => handleCanvasSelectionShortcut(event, commands));
  fireEvent.keyDown(input, { key: 'm', code: 'KeyM' });
  expect(result.current.tool).toBe('marquee');
  fireEvent.click(view.getByRole('button'));
  expect(result.current.tool).toBe('pointer');
  input.remove();
});
