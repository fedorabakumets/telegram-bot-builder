/** @fileoverview История вставки после реального обработчика повторных данных панели свойств. */
import { act, renderHook } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import type { BotData } from '@shared/schema';
import { useBotEditor } from '../canvas/use-bot-editor';
import { useNodeHandlers } from '@/pages/editor/hooks/use-node-handlers';

/** Неизменные данные исключают реальные изменения свойств после вставки. */
const initial = { nodes: [{ id: 'a', type: 'delay', position: { x: 0, y: 0 },
  data: { buttons: [], delaySeconds: 2, variableFilters: [],
    keyboardLayout: { autoLayout: true, columns: 2, rows: [] } } }] } as unknown as BotData;
/** Журнал и синхронизация листов не должны вызываться для повторных значений. */
const log = vi.fn();
const sync = vi.fn();

/** Соединяет действующий редактор с тем же обработчиком, который получает панель свойств. */
function usePropertyEditor() {
  const editor = useBotEditor(initial, '28/a');
  const handlers = useNodeHandlers({ nodes: editor.nodes, updateNode: editor.updateNode,
    updateNodeData: editor.updateNodeData, saveToHistory: editor.saveToHistory,
    onActionLog: log, setBotDataWithSheets: sync,
    botDataWithSheets: { activeSheetId: 'a', sheets: [{ id: 'a', nodes: editor.nodes }] } as never });
  return { ...editor, ...handlers };
}
afterEach(() => { localStorage.clear(); log.mockClear(); sync.mockClear(); });

it('одна отмена после вставки и повторного patch панели удаляет вставку целиком', () => {
  const { result } = renderHook(usePropertyEditor);
  act(() => result.current.copyToClipboard(['a']));
  act(() => result.current.pasteFromClipboard());
  const inserted = result.current.nodes[1];
  act(() => result.current.handleNodeUpdateWithSheets(inserted.id, { variableFilters: [] }));
  expect(log).not.toHaveBeenCalled();
  expect(sync).not.toHaveBeenCalled();
  act(() => result.current.undo());
  expect(result.current.nodes).toEqual(initial.nodes);
  expect(result.current.canUndo).toBe(false);
});

it('отсутствующий узел и повторная полная замена не создают history или sync', () => {
  const { result } = renderHook(usePropertyEditor);
  const source = result.current.nodes;
  act(() => result.current.handleNodeUpdateWithSheets('missing', { delaySeconds: 10 }));
  act(() => result.current.handleNodeDataReplace('a', structuredClone(source[0].data)));
  act(() => result.current.handleNodeDataReplace('a', Object.fromEntries(Object.entries(source[0].data).reverse()) as never));
  expect(result.current.nodes).toBe(source);
  expect(result.current.canUndo).toBe(false);
  expect(sync).not.toHaveBeenCalled();
});
