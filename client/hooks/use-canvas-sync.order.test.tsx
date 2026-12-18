/** @fileoverview Проверка порядка ревизий, отложенных конфликтов и изоляции входящих снимков при смене проекта. */
import { act, cleanup, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { useCanvasSync } from './use-canvas-sync';
import { CanvasTestChannel as Channel, installCanvasTestTransport } from './canvas-sync/canvas-sync-test-transport';

/**
 * Создаёт подтверждённый удалённый снимок с независимым временем доставки.
 * @param projectId - Проект сообщения.
 * @param revision - Серверная ревизия.
 * @param timestamp - Время сообщения.
 * @returns Пакет внешнего изменения.
 */
function message(projectId: number, revision: number, timestamp: number) {
  return { type: 'canvas-sync', tabId: 'remote', projectId, revision, timestamp,
    data: { sheets: [], version: 2, activeSheetId: `remote-${projectId}-${revision}` } };
}
beforeEach(() => { vi.useFakeTimers(); installCanvasTestTransport(); });
afterEach(() => { cleanup(); vi.clearAllTimers(); vi.useRealTimers(); vi.unstubAllGlobals(); });

/** После сохранения даже более позднее время старого черновика не возвращает удалённые узлы. */
it('после сохранения принимает только черновики на актуальной базе', () => {
  const onRemoteUpdate = vi.fn();
  const local = { sheets: [], version: 2, activeSheetId: 'local' };
  const hook = renderHook((savedRevision: number) => useCanvasSync({
    projectId: 1, savedRevision, botDataWithSheets: local, onRemoteUpdate,
  }), { initialProps: 5 });
  const draft = { ...message(1, 5, 999), revision: undefined };
  hook.rerender(6);
  const channel = Channel.instances[0];
  act(() => channel.receive(draft));
  act(() => channel.receive({ ...draft, baseRevision: 5 }));
  act(() => channel.receive({ ...draft, baseRevision: 7 }));
  expect(onRemoteUpdate).not.toHaveBeenCalled();
  act(() => channel.receive({ ...draft, baseRevision: 6, timestamp: 1 }));
  expect(onRemoteUpdate).toHaveBeenCalledExactlyOnceWith(draft.data);
});

it('сохраняет локальный черновик, затем применяет только наибольшую отложенную ревизию без обратного эха', () => {
  const onRemoteUpdate = vi.fn();
  const onRemoteSync = vi.fn();
  const onRemoteConflict = vi.fn();
  const local = { sheets: [], version: 2, activeSheetId: 'local' };
  const hook = renderHook(({ dirty }) => useCanvasSync({ projectId: 1, savedRevision: 5,
    hasLocalChanges: dirty, botDataWithSheets: local, onRemoteUpdate, onRemoteSync, onRemoteConflict }),
  { initialProps: { dirty: true } });
  const latest = message(1, 7, 50);
  act(() => Channel.instances[0].receive(latest));
  act(() => Channel.instances[0].receive(message(1, 6, 999)));
  expect(onRemoteUpdate).not.toHaveBeenCalled();
  expect(onRemoteSync).not.toHaveBeenCalled();
  expect(onRemoteConflict).toHaveBeenCalledExactlyOnceWith(latest);
  hook.rerender({ dirty: false });
  expect(onRemoteUpdate).toHaveBeenCalledExactlyOnceWith(latest.data);
  const newer = message(1, 8, 1);
  act(() => Channel.instances[0].receive(newer));
  act(() => Channel.instances[0].receive(message(1, 7, 10000)));
  expect(onRemoteUpdate).toHaveBeenCalledTimes(2);
  expect(onRemoteUpdate).toHaveBeenLastCalledWith(newer.data);
  expect(Channel.instances[0].postMessage).not.toHaveBeenCalled();
});

it('не переносит конфликт и поздние сообщения старого канала на другой проект', () => {
  const onRemoteUpdate = vi.fn();
  const local = { sheets: [], version: 2, activeSheetId: 'local' };
  const hook = renderHook(({ projectId, dirty }) => useCanvasSync({ projectId, savedRevision: 1,
    hasLocalChanges: dirty, botDataWithSheets: local, onRemoteUpdate }),
  { initialProps: { projectId: 1, dirty: true } });
  const old = Channel.instances[0];
  act(() => old.receive(message(1, 3, 100)));
  hook.rerender({ projectId: 2, dirty: true });
  hook.rerender({ projectId: 2, dirty: false });
  act(() => old.receive(message(1, 4, 200)));
  act(() => Channel.instances[1].receive(message(1, 5, 300)));
  expect(onRemoteUpdate).not.toHaveBeenCalled();
  const current = message(2, 2, 1);
  act(() => Channel.instances[1].receive(current));
  expect(onRemoteUpdate).toHaveBeenCalledExactlyOnceWith(current.data);
});
