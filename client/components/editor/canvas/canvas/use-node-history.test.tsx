/** @fileoverview Регрессии истории до команды: точный undo/redo, ограничение глубины и изоляция проекта/листа. */
import { act, cleanup, renderHook } from '@testing-library/react';
import { useState } from 'react';
import { afterEach, expect, it, vi } from 'vitest';
import type { Node } from '@shared/schema';
import { useNodeHistory } from './use-node-history';

/**
 * Создаёт узел с дробной координатой для проверки точности снимков.
 * @param x - Позиция узла.
 * @returns Минимальный узел.
 */
function node(x: number): Node { return { id: 'one', type: 'delay', position: { x, y: 1.75 }, data: { buttons: [] } } as unknown as Node; }
/**
 * Соединяет историю с настоящим состоянием React.
 * @param scope - Проект и лист.
 * @returns Узлы и команды изменения/истории.
 */
function useEditor({ scope = '12:sheet' } = {}) {
  const [nodes, setNodes] = useState([node(0.25)]);
  return { nodes, setNodes, ...useNodeHistory(nodes, setNodes, scope) };
}
afterEach(() => { cleanup(); vi.restoreAllMocks(); });

it('две отмены и два повтора точно возвращают последовательные дробные координаты', () => {
  const { result } = renderHook(useEditor);
  for (const x of [20.5, 80.75]) {
    act(() => result.current.saveToHistory());
    act(() => result.current.setNodes([node(x)]));
  }
  act(() => result.current.undo()); expect(result.current.nodes[0].position.x).toBe(20.5);
  act(() => result.current.undo()); expect(result.current.nodes[0].position.x).toBe(0.25);
  expect(result.current.canUndo).toBe(false);
  act(() => result.current.redo()); expect(result.current.nodes[0].position.x).toBe(20.5);
  act(() => result.current.redo()); expect(result.current.nodes[0].position.x).toBe(80.75);
  expect(result.current.canRedo).toBe(false);
});
it('после ограничения глубины сохраняет 50 исправных отмен без индекса за границей', () => {
  const { result } = renderHook(useEditor);
  for (let x = 1; x <= 60; x++) {
    act(() => result.current.saveToHistory());
    act(() => result.current.setNodes([node(x)]));
  }
  act(() => result.current.undoSteps(50));
  expect(result.current.nodes[0].position.x).toBe(10);
  expect(result.current.canUndo).toBe(false);
  for (let x = 0; x < 50; x++) act(() => result.current.redo());
  expect(result.current.nodes[0].position.x).toBe(60);
});
it('новая команда сразу после undo не теряется из-за таймера и отменяет ветку redo', () => {
  const { result } = renderHook(useEditor);
  act(() => result.current.saveToHistory()); act(() => result.current.setNodes([node(10)]));
  act(() => result.current.undo());
  act(() => result.current.saveToHistory()); act(() => result.current.setNodes([node(15)]));
  expect(result.current.canRedo).toBe(false);
  act(() => result.current.undo()); expect(result.current.nodes[0].position.x).toBe(0.25);
});
it('смена проекта либо листа сразу изолирует команды старой области', () => {
  const { result, rerender } = renderHook(useEditor, { initialProps: { scope: '12:first' } });
  act(() => result.current.saveToHistory()); act(() => result.current.setNodes([node(10)]));
  rerender({ scope: '28:second' });
  act(() => result.current.setNodes([node(40)])); act(() => result.current.undo());
  expect(result.current.nodes[0].position.x).toBe(40);
  expect(result.current.canUndo).toBe(false); expect(result.current.canRedo).toBe(false);
});
it('не создаёт JSON-строки и повторный снимок без изменений при начале команды', () => {
  const { result } = renderHook(useEditor);
  const stringify = vi.spyOn(JSON, 'stringify');
  act(() => { result.current.saveToHistory(); result.current.saveToHistory(); });
  expect(stringify).not.toHaveBeenCalled();
  expect(result.current.canUndo).toBe(false);
  act(() => result.current.setNodes([node(10)])); act(() => result.current.undo());
  expect(result.current.nodes[0].position.x).toBe(0.25);
  expect(result.current.canUndo).toBe(false);
});
it('нажатие и отмена жеста без движения сохраняют доступную ветку redo', () => {
  const { result } = renderHook(useEditor);
  act(() => result.current.saveToHistory()); act(() => result.current.setNodes([node(10)]));
  act(() => result.current.undo());
  act(() => result.current.saveToHistory());
  act(() => result.current.cancelHistorySnapshot());
  expect(result.current.canUndo).toBe(false); expect(result.current.canRedo).toBe(true);
  act(() => result.current.redo());
  expect(result.current.nodes[0].position.x).toBe(10);
});
it('после отмены жеста удалённое обновление не становится локальной командой', () => {
  const { result } = renderHook(useEditor);
  act(() => result.current.saveToHistory());
  act(() => result.current.cancelHistorySnapshot());
  act(() => result.current.setNodes([node(33)]));
  expect(result.current.canUndo).toBe(false);
  act(() => result.current.undo());
  expect(result.current.nodes[0].position.x).toBe(33);
});
