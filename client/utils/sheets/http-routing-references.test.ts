/** @fileoverview Жизненный цикл выходов HTTP-ноды при работе с листами, буфером обмена и историей редактора. */
import { act, renderHook } from '@testing-library/react';
import { expect, it } from 'vitest';
import { botDataWithSheetsSchema, nodeSchema } from '@shared/schema';
import { useBotEditor } from '@/components/editor/canvas/canvas/use-bot-editor';
import { useEditorNodeDeletion } from '@/pages/editor/hooks/use-editor-node-deletion';
import { clearExternalNodeReferences } from './clear-external-references';
import { deleteSheet, duplicateSheet } from './sheet-crud';

/**
 * Собирает ноду через ту же схему, которая проверяет импортированный проект.
 * @param id - Идентификатор ноды.
 * @param data - Настройки HTTP-запроса или сообщения.
 * @returns Полный узел для редактора.
 */
function node(id: string, data = {}) {
  return nodeSchema.parse({ id, type: id === 'http' ? 'http_request' : 'message', position: { x: 0, y: 0 }, data });
}
const request = node('http', { httpRequestRoutingMode: 'success_error', enableAutoTransition: true,
  autoTransitionTo: 'ok', httpRequestErrorTarget: 'err' });
const graph = { nodes: [request, node('ok'), node('err')] };

it('старый запрос не получает режим автоматически, выбранный режим и цели переживают JSON', () => {
  expect(node('http').data.httpRequestRoutingMode).toBeUndefined();
  for (const mode of ['after_request', 'success_error']) {
    const saved = node('http', { ...request.data, httpRequestRoutingMode: mode });
    expect(nodeSchema.parse(JSON.parse(JSON.stringify(saved))).data).toMatchObject({
      httpRequestRoutingMode: mode, httpRequestErrorTarget: 'err', autoTransitionTo: 'ok',
    });
  }
  expect(nodeSchema.safeParse({ ...request, data: { httpRequestRoutingMode: 'invented' } }).success).toBe(false);
});

it('редактор атомарно удаляет только исчезнувший выход и восстанавливает его штатной отменой', () => {
  const { result } = renderHook(() => {
    const editor = useBotEditor(graph, 'http/request');
    const deletion = useEditorNodeDeletion({ saveToHistory: editor.saveToHistory, updateNodes: editor.updateNodes,
      selectedId: editor.selectedNodeId, select: editor.setSelectedNodeId, log: () => {} });
    return { editor, deletion };
  });
  act(() => result.current.deletion.deleteNode('err'));
  expect(result.current.editor.nodes[0].data.httpRequestErrorTarget).toBeUndefined();
  expect(result.current.editor.nodes[0].data.autoTransitionTo).toBe('ok');
  act(() => result.current.editor.undo());
  expect(result.current.editor.nodes[0].data.httpRequestErrorTarget).toBe('err');
  act(() => result.current.deletion.deleteNodes(['ok', 'err']));
  expect(result.current.editor.nodes[0].data).toMatchObject({ httpRequestRoutingMode: 'success_error', enableAutoTransition: false });
  expect(result.current.editor.nodes[0].data.autoTransitionTo).toBeUndefined();
  expect(result.current.editor.nodes[0].data.httpRequestErrorTarget).toBeUndefined();
});

it('дублирование и вставка группы указывают на копии обеих целевых нод', () => {
  const { result } = renderHook(() => useBotEditor(graph, 'http/paste'));
  const all = graph.nodes.map(n => n.id);
  act(() => { result.current.copyToClipboard(all); });
  act(() => { result.current.pasteFromClipboard(300, 200); });
  expect(result.current.nodes).toHaveLength(6);
  const [http, ok, err] = result.current.nodes.slice(3);
  expect(http.data).toMatchObject({ autoTransitionTo: ok.id, httpRequestErrorTarget: err.id });
  const sheet = botDataWithSheetsSchema.parse({ sheets: [{ id: 'one', name: 'Основной', ...graph }] }).sheets[0];
  const [copied, copiedOk, copiedErr] = duplicateSheet(sheet).nodes;
  expect(copied.data).toMatchObject({ autoTransitionTo: copiedOk.id, httpRequestErrorTarget: copiedErr.id });
  expect(clearExternalNodeReferences(request.data, new Set(['http','ok'])).httpRequestErrorTarget).toBeUndefined();
  expect(clearExternalNodeReferences(request.data, new Set(['http','err'])).httpRequestErrorTarget).toBe('err');
});

it('при удалении листа удаляется привязка к нему, пока в проекте нет другого узла с таким ID', () => {
  const project = botDataWithSheetsSchema.parse({ activeSheetId: 'main', sheets: [
    { id: 'main', name: 'Основной', nodes: [request, node('ok')] }, { id: 'remove', name: 'Второй', nodes: [node('err'), node('ok')] },
  ] });
  const source = deleteSheet(project, 'remove').sheets[0].nodes[0];
  expect(source.data.autoTransitionTo).toBe('ok');
  expect(source.data.httpRequestErrorTarget).toBeUndefined();
  expect(project.sheets[0].nodes[0].data.httpRequestErrorTarget).toBe('err');
});
