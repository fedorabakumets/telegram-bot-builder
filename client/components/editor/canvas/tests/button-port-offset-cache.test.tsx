/** @fileoverview Жизненный цикл кеша портов: область, удаление, поздние измерения и стабильный LOD. */
import { act, cleanup, renderHook } from '@testing-library/react';
import { afterEach, expect, it } from 'vitest';
import type { Node } from '@/types/bot';
import { useButtonPortOffsets } from '../canvas/use-button-port-offsets';
import { buttonPortKey } from '../canvas-node/button-port-key';
afterEach(cleanup);
/** Создаёт клавиатуру с заданными кнопками без сохранённого перехода. */
function keyboard(id: string, buttons: string[]): Node {
  return { id, type: 'keyboard', position: { x: 0, y: 0 }, data: { buttons: buttons.map(buttonId => ({ id: buttonId, text: buttonId, action: 'goto' })) } } as Node;
}
const point = { x: 100.25, y: 150.5 };

it('удаляет кнопки и узлы, отвергает поздние измерения и сохраняет неизменный снимок после повторного монтажа', () => {
  const first = keyboard('first', ['keep', 'remove']);
  const second = keyboard('second', ['keep']);
  const view = renderHook(({ nodes }) => useButtonPortOffsets(nodes, '28:sheet'), { initialProps: { nodes: [first, second] } });
  const mount = view.result.current.mount;
  act(() => { mount('first', 'keep', point); mount('first', 'remove', point); mount('second', 'keep', point); });
  const measured = view.result.current.offsets;
  act(() => mount('first', 'keep', { ...point }));
  expect(view.result.current.offsets).toBe(measured);
  view.rerender({ nodes: [keyboard('first', ['keep'])] });
  expect([...view.result.current.offsets.keys()]).toEqual([buttonPortKey('first', 'keep')]);
  expect(view.result.current.mount).toBe(mount);
  act(() => { mount('first', 'remove', point); mount('second', 'keep', point); });
  expect(view.result.current.offsets.size).toBe(1);
});

it('в первом рендере нового листа не отдаёт старую геометрию и не принимает callback предыдущей области', () => {
  const nodes = [keyboard('same-node', ['same-button'])];
  const renders: number[] = [];
  const view = renderHook(({ scope }) => {
    const cache = useButtonPortOffsets(nodes, scope);
    renders.push(cache.offsets.size);
    return cache;
  }, { initialProps: { scope: '28:first' } });
  const oldMount = view.result.current.mount;
  act(() => oldMount('same-node', 'same-button', point));
  renders.length = 0;
  view.rerender({ scope: '28:second' });
  expect(renders.every(size => size === 0)).toBe(true);
  act(() => oldMount('same-node', 'same-button', point));
  expect(view.result.current.offsets.size).toBe(0);
  act(() => view.result.current.mount('same-node', 'same-button', { x: 20.5, y: 30.25 }));
  expect(view.result.current.offsets.get(buttonPortKey('same-node', 'same-button'))).toEqual({ x: 20.5, y: 30.25 });
});

it('сохраняет независимые порты одинаковых ветвей и постоянные выходы до назначения цели', () => {
  const nodes = [
    { ...keyboard('branch-a', []), type: 'condition', data: { branches: [{ id: 'else', operator: 'else' }] } },
    { ...keyboard('branch-b', []), type: 'condition', data: { branches: [{ id: 'else', operator: 'else' }] } },
    { ...keyboard('loop', []), type: 'loop' },
    { ...keyboard('parallel', []), type: 'parallel_split', data: { parallelBranches: [{ id: 'parallel-a' }] } },
  ] as unknown as Node[];
  const view = renderHook(() => useButtonPortOffsets(nodes, '28:sheet'));
  act(() => { view.result.current.mount('branch-a', 'else', point); view.result.current.mount('branch-b', 'else', { x: 30, y: 40 }); view.result.current.mount('loop', 'loop-body', point); view.result.current.mount('parallel', 'parallel-a', point); });
  expect(view.result.current.offsets.size).toBe(4);
  expect(view.result.current.offsets.get(buttonPortKey('branch-a', 'else'))).toEqual(point);
  expect(view.result.current.offsets.get(buttonPortKey('branch-b', 'else'))).toEqual({ x: 30, y: 40 });
});

it('после A→B→A отвергает отложенный callback прежнего поколения A', () => {
  const nodes = [keyboard('same', ['button'])];
  const view = renderHook(({ scope }) => useButtonPortOffsets(nodes, scope), { initialProps: { scope: 'A' } });
  const oldA = view.result.current.mount;
  act(() => oldA('same', 'button', point));
  view.rerender({ scope: 'B' });
  view.rerender({ scope: 'A' });
  const fresh = { x: 25.25, y: 30.75 };
  act(() => view.result.current.mount('same', 'button', fresh));
  const snapshot = view.result.current.offsets;
  act(() => oldA('same', 'button', point));
  expect(view.result.current.offsets).toBe(snapshot);
  expect(view.result.current.offsets.get(buttonPortKey('same', 'button'))).toEqual(fresh);
});
