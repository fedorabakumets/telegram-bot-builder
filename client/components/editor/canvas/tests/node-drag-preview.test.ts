/** @fileoverview Регрессии локального предпросмотра drag: последняя позиция, отмена и групповая фиксация. */
import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import type { Node } from '@/types/bot';
import { useNodeDragPreview } from '../canvas/use-node-drag-preview';

/** Неотрисованные браузерные кадры для проверки отпускания раньше следующего кадра. */
const frames = new Map<number, FrameRequestCallback>();
/** Следующий идентификатор кадра теста. */
let frameId = 0;
beforeEach(() => {
  frames.clear(); frameId = 0;
  vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) => { frames.set(++frameId, callback); return frameId; });
  vi.stubGlobal('cancelAnimationFrame', (id: number) => frames.delete(id));
});
afterEach(() => { vi.unstubAllGlobals(); });

/**
 * Создаёт исходные узлы с расстоянием, не зависящим от якоря drag.
 * @returns Три узла, один из которых не входит в выделение.
 */
function nodes(): Node[] {
  return [
    { id: 'a', position: { x: 20, y: 40 } },
    { id: 'b', position: { x: 80, y: 100 } },
    { id: 'c', position: { x: 400, y: 200 } },
  ] as Node[];
}
/**
 * Рисует один накопленный кадр, не меняя данные проекта.
 * @returns Завершение отрисовки текущей очереди.
 */
function paint() {
  act(() => { const pending = Array.from(frames.values()); frames.clear(); pending.forEach(callback => callback(0)); });
}

it('фиксирует последнюю позицию до отрисовки кадра ровно один раз', () => {
  const original = nodes();
  const commit = vi.fn();
  const { result } = renderHook(() => useNodeDragPreview({ scopeKey: 'project-28/sheet-a', nodes: original, onNodeMove: commit }));
  act(() => { result.current.start('a'); result.current.move('a', { x: 100, y: 140 }); });
  act(() => result.current.move('a', { x: 180, y: 220 }));
  expect(commit).not.toHaveBeenCalled();
  expect(result.current.previewNodes).toBe(original);
  act(() => result.current.end('a'));
  expect(commit).toHaveBeenCalledExactlyOnceWith('a', { x: 180, y: 220 });
  expect(frames.size).toBe(0);
  expect(original[0].position).toEqual({ x: 20, y: 40 });
});

it('отмена возвращает исходную геометрию без записи и не восстанавливает черновик поздним кадром', () => {
  const original = nodes();
  const commit = vi.fn(); const cancel = vi.fn();
  const { result } = renderHook(() => useNodeDragPreview({ scopeKey: 'project-28/sheet-a', nodes: original, onNodeMove: commit, onNodeMoveCancel: cancel }));
  act(() => { result.current.start('a'); result.current.move('a', { x: 100, y: 140 }); });
  paint();
  expect(result.current.previewNodes[0].position).toEqual({ x: 100, y: 140 });
  act(() => result.current.move('a', { x: 180, y: 220 }));
  act(() => result.current.cancel('a'));
  paint();
  expect(result.current.previewNodes).toBe(original);
  expect(commit).not.toHaveBeenCalled();
  expect(cancel).toHaveBeenCalledExactlyOnceWith('a');
});

it('группа сохраняет взаимное расстояние и фиксируется одной записью без изменения остальных узлов', () => {
  const original = nodes();
  const commit = vi.fn(); const batch = vi.fn();
  const { result } = renderHook(() => useNodeDragPreview({
    scopeKey: 'project-28/sheet-a', nodes: original, selectedNodeIds: new Set(['a', 'b']), onNodeMove: commit, onNodesUpdate: batch,
  }));
  act(() => { result.current.start('a'); result.current.move('a', { x: 140, y: 100 }); });
  paint();
  expect(result.current.previewNodes.map(node => node.position)).toEqual([
    { x: 140, y: 100 }, { x: 200, y: 160 }, { x: 400, y: 200 },
  ]);
  act(() => result.current.end('a'));
  expect(batch).toHaveBeenCalledOnce(); expect(commit).not.toHaveBeenCalled();
  expect(batch.mock.calls[0][0][2]).toBe(original[2]);
  expect(original[0].position).toEqual({ x: 20, y: 40 });
});

it('возврат якоря в исходную позицию не создаёт запись в проект', () => {
  const original = nodes(); const commit = vi.fn();
  const { result } = renderHook(() => useNodeDragPreview({ scopeKey: 'project-28/sheet-a', nodes: original, onNodeMove: commit }));
  act(() => { result.current.start('a'); result.current.move('a', { x: 100, y: 140 }); });
  paint();
  act(() => { result.current.move('a', original[0].position); result.current.end('a'); });
  expect(commit).not.toHaveBeenCalled();
  expect(result.current.previewNodes).toBe(original);
});

it.each(['project-12/sheet-b', 'project-28/sheet-b', 'project-28/sheet-a'])('замена данных или области %s отклоняет старый drag с теми же ID узлов', scopeKey => {
  const previous = nodes(); const current = nodes().map(node => ({ ...node, position: { x: 1000, y: 1200 } }));
  const oldCommit = vi.fn(); const newCommit = vi.fn(); const newEnd = vi.fn();
  const { result, rerender } = renderHook(options => useNodeDragPreview(options), { initialProps: {
    scopeKey: 'project-28/sheet-a', nodes: previous, onNodeMove: oldCommit, onNodeMoveEnd: vi.fn(),
  } });
  act(() => { result.current.start('a'); result.current.move('a', { x: 140, y: 100 }); });
  rerender({ scopeKey, nodes: current, onNodeMove: newCommit, onNodeMoveEnd: newEnd });
  act(() => result.current.end('a'));
  paint();
  expect(result.current.previewNodes).toBe(current);
  expect(oldCommit).not.toHaveBeenCalled(); expect(newCommit).not.toHaveBeenCalled();
  expect(newEnd).not.toHaveBeenCalled();
  act(() => { result.current.start('a'); result.current.move('a', { x: 1040, y: 1220 }); result.current.end('a'); });
  expect(newCommit).toHaveBeenCalledExactlyOnceWith('a', { x: 1040, y: 1220 });
});
