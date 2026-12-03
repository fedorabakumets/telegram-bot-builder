/** @fileoverview Создание и открытие развилки HTTP-кодов с настоящими состоянием и историей редактора. */
import { act, cleanup, renderHook } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { botDataWithSheetsSchema } from '@shared/schema/tables/bot-sheets';
import { nodeSchema, type Node } from '@shared/schema/tables/node-schema';
import { useBotEditor } from '@/components/editor/canvas/canvas/use-bot-editor';
import { useEditorHttpStatusBranch } from './use-editor-http-status-branch';

afterEach(cleanup);

/** Формирует ноду с обычными значениями из схемы проекта. */
function node(id: string, type: Node['type'], data: Partial<Node['data']> = {}): Node {
  return nodeSchema.parse({ id, type, data, position: { x: 25, y: 40 } });
}

/**
 * Подключает команду панели к истории и выделению из редактора, сохраняя второй лист для межлистовых переходов.
 * @param local - Узлы текущего листа.
 * @param other - Узлы соседнего листа.
 * @returns Состояние редактора и наблюдаемые эффекты команды.
 */
function openEditor(local: Node[], other: Node[] = []) {
  const project = botDataWithSheetsSchema.parse({ activeSheetId: 'active', sheets: [
    { id: 'active', name: 'Основной', nodes: local }, { id: 'other', name: 'Другой', nodes: other },
  ] });
  const begin = vi.fn(), focus = vi.fn(), navigate = vi.fn(), log = vi.fn();
  const { result } = renderHook(() => {
    const scope = 'project:active';
    const editor = useBotEditor({ nodes: local }, scope);
    const branch = useEditorHttpStatusBranch({
      nodes: editor.nodes, project, scope, updateNodes: editor.updateNodes, navigate, log,
      saveToHistory: () => { begin(); editor.saveToHistory(); },
      focus: id => { focus(id); editor.setSelectedNodeId(id); },
    });
    return { ...editor, branch };
  });
  return { result, begin, focus, navigate, log };
}

it('после двойного нажатия и повторного открытия отменяет создание условия и настройку источника одним действием', () => {
  const source = node('request', 'http_request', { httpRequestUrl: '/orders' });
  const { result, begin, focus, log } = openEditor([source]);
  act(() => { result.current.branch(source, ['201', '404']); result.current.branch(source, ['201', '404']); });
  const created = result.current.nodes;
  expect(created).toHaveLength(2);
  const condition = created.find(entry => entry.type === 'condition')!;
  const http = created.find(entry => entry.id === source.id)!;
  expect(http.data.httpRequestStatusVariable).toBeTruthy();
  expect(condition.data.variable).toBe(http.data.httpRequestStatusVariable);
  expect(http.data.autoTransitionTo).toBe(condition.id);
  expect(result.current.selectedNodeId).toBe(condition.id);
  act(() => { result.current.setSelectedNodeId(source.id); });
  act(() => { result.current.branch(http, []); });
  expect(result.current.selectedNodeId).toBe(condition.id);
  expect(focus).toHaveBeenLastCalledWith(condition.id);
  expect(result.current.nodes).toBe(created);
  expect(begin).toHaveBeenCalledTimes(1);
  expect(log).toHaveBeenCalledTimes(1);
  act(() => result.current.undo());
  expect(result.current.nodes).toEqual([source]);
  expect(result.current.canUndo).toBe(false);
  act(() => result.current.redo());
  expect(result.current.nodes).toEqual(created);
  expect(result.current.canRedo).toBe(false);
});

it('использует имя статуса, введённое в том же событии перед созданием развилки', () => {
  const source = node('request', 'http_request');
  const { result } = openEditor([source]);
  act(() => {
    result.current.updateNodeData(source.id, { httpRequestStatusVariable: 'manual_code' });
    result.current.branch(source, ['202']);
  });
  expect(result.current.nodes.find(entry => entry.type === 'condition')?.data.variable).toBe('manual_code');
  act(() => result.current.undo());
  expect(result.current.nodes).toHaveLength(1);
  expect(result.current.nodes[0].data.httpRequestStatusVariable).toBe('manual_code');
});

it('открывает связанное условие старой HTTP-ноды на соседнем листе без изменения графа и истории', () => {
  const target = node('stock-status', 'condition', { variable: 'stock_code' });
  const source = node('stock', 'http_request', { autoTransitionTo: target.id, httpRequestStatusVariable: 'stock_code' });
  const { result, begin, focus, navigate, log } = openEditor([source], [target]);
  act(() => result.current.branch(source, ['200']));
  expect(navigate).toHaveBeenCalledExactlyOnceWith(target.id);
  expect(focus).not.toHaveBeenCalled();
  expect(log).not.toHaveBeenCalled();
  expect(begin).not.toHaveBeenCalled();
  expect(result.current.nodes).toEqual([source]);
  expect(result.current.canUndo).toBe(false);
});
