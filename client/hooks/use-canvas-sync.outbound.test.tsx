/** @fileoverview Регрессии отложенной сериализации, последнего снимка и изоляции исходящей синхронизации. */
import { act, cleanup, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { useCanvasSync } from './use-canvas-sync';
import { CanvasTestChannel as Channel, CanvasTestSocket as Socket, installCanvasTestTransport } from './canvas-sync/canvas-sync-test-transport';

/** Создаёт различимый снимок канваса для проверки порядка доставки.
 * @param id - Маркер содержимого.
 * @returns Минимальные данные проекта.
 */
const snapshot = (id: string) => ({ sheets: [], version: 2, activeSheetId: id });
/** Начальный снимок загружается с сервера и не считается локальным черновиком. */
const initialProps = { projectId: 1, localDraftProjectId: undefined as number | undefined,
  botDataWithSheets: snapshot('initial'), enabled: true };
beforeEach(() => { vi.useFakeTimers(); vi.setSystemTime(1000); installCanvasTestTransport(); });
afterEach(() => { cleanup(); vi.clearAllTimers(); vi.useRealTimers(); vi.restoreAllMocks(); vi.unstubAllGlobals(); });

/**
 * Создаёт настоящий хук с управляемыми ререндерами.
 * @returns Хук и обработчик удалённого снимка.
 */
function renderSync() {
  const onRemoteUpdate = vi.fn();
  const hook = renderHook(props => useCanvasSync({ ...props, debounceMs: 120, onRemoteUpdate }), { initialProps });
  return { ...hook, onRemoteUpdate };
}

it('сериализует отправляемые снимки, объединяя быстрые изменения в последний trailing пакет', async () => {
  const hook = renderSync();
  const drafts = Array.from({ length: 10 }, (_, index) => snapshot(`draft-${index}`));
  const serialized = vi.spyOn(JSON, 'stringify');
  drafts.forEach(data => hook.rerender({ ...initialProps, localDraftProjectId: 1, botDataWithSheets: data }));
  const count = () => serialized.mock.calls.filter(([value]) => drafts.includes(value as typeof drafts[number])).length;
  expect(Channel.instances[0].postMessage).toHaveBeenCalledTimes(1);
  expect(count()).toBe(1);
  await act(() => vi.advanceTimersByTimeAsync(121));
  expect(Channel.instances[0].postMessage).toHaveBeenCalledTimes(2);
  expect(Channel.instances[0].postMessage.mock.lastCall?.[0].data).toEqual(drafts[9]);
  expect(JSON.parse(Socket.instances[0].send.mock.lastCall?.[0]).data).toEqual(drafts[9]);
  expect(count()).toBe(2);
});

/** Проверяем оба транспорта при расхождении серверного кэша и локальной базы. */
it('передаёт базу черновика без подтверждения более новой ревизии', () => {
  renderHook(() => useCanvasSync({ ...initialProps, localDraftProjectId: 1,
    savedRevision: 9, draftBaseRevision: 8, onRemoteUpdate: vi.fn() }));
  const broadcast = Channel.instances[0].postMessage.mock.lastCall?.[0];
  const socket = JSON.parse(Socket.instances[0].send.mock.lastCall?.[0]);
  for (const packet of [broadcast, socket]) {
    expect(packet.baseRevision).toBe(8);
    expect(packet.revision).toBeUndefined();
  }
});

it('не отправляет начальную загрузку и не сериализует чистые снимки на каждом ререндере', () => {
  const hook = renderSync();
  const clean = Array.from({ length: 10 }, () => snapshot('initial'));
  const serialized = vi.spyOn(JSON, 'stringify');
  clean.forEach(data => hook.rerender({ ...initialProps, botDataWithSheets: data }));
  expect(serialized.mock.calls.some(([value]) => clean.includes(value as typeof clean[number]))).toBe(false);
  expect(Channel.instances[0].postMessage).not.toHaveBeenCalled();
  expect(Socket.instances[0].send).not.toHaveBeenCalled();
});

it.each(['disabled', 'unmount'] as const)('отменяет trailing пакет при %s', async mode => {
  const hook = renderSync();
  hook.rerender({ ...initialProps, localDraftProjectId: 1, botDataWithSheets: snapshot('leading') });
  const trailing = snapshot('cancelled');
  const props = { ...initialProps, localDraftProjectId: 1, botDataWithSheets: trailing };
  hook.rerender(props);
  const serialized = vi.spyOn(JSON, 'stringify');
  if (mode === 'unmount') hook.unmount();
  else hook.rerender({ ...props, enabled: false });
  await act(() => vi.advanceTimersByTimeAsync(121));
  expect(Channel.instances[0].postMessage).toHaveBeenCalledTimes(1);
  expect(serialized.mock.calls.some(([value]) => value === trailing)).toBe(false);
});

it('не отправляет снимок прошлого проекта в новый канал и сохраняет leading нового проекта', async () => {
  const hook = renderSync();
  hook.rerender({ ...initialProps, localDraftProjectId: 1, botDataWithSheets: snapshot('first-leading') });
  const old = snapshot('old-trailing');
  hook.rerender({ ...initialProps, localDraftProjectId: 1, botDataWithSheets: old });
  hook.rerender({ ...initialProps, projectId: 2, localDraftProjectId: 1, botDataWithSheets: old });
  expect(Channel.instances[0].postMessage).toHaveBeenCalledTimes(1);
  expect(Channel.instances[1].postMessage).not.toHaveBeenCalled();
  const next = snapshot('second-leading');
  hook.rerender({ ...initialProps, projectId: 2, localDraftProjectId: 2, botDataWithSheets: next });
  expect(Channel.instances[1].postMessage).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ projectId: 2, data: next }));
  await act(() => vi.advanceTimersByTimeAsync(121));
  expect(Channel.instances[0].postMessage).toHaveBeenCalledTimes(1);
  expect(Channel.instances[1].postMessage).toHaveBeenCalledTimes(1);
});

it('принимает удалённый снимок без обратного эха даже с сохранившимся маркером локального проекта', async () => {
  const hook = renderSync();
  const remote = snapshot('remote');
  act(() => Channel.instances[0].receive({ type: 'canvas-sync', projectId: 1,
    tabId: 'other', timestamp: 2000, revision: 6, data: remote }));
  expect(hook.onRemoteUpdate).toHaveBeenCalledExactlyOnceWith(remote);
  hook.rerender({ ...initialProps, localDraftProjectId: 1, botDataWithSheets: remote });
  await act(() => vi.advanceTimersByTimeAsync(121));
  expect(Channel.instances[0].postMessage).not.toHaveBeenCalled();
  expect(Socket.instances[0].send).not.toHaveBeenCalled();
});
