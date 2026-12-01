/** @fileoverview Повторный polling логов не применяет равные снимки и сохраняет границу запуска и начала запроса. */
import { act, cleanup, renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import type { BotLog } from '@shared/schema';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
const mocks = vi.hoisted(() => ({ request: vi.fn(), replace: vi.fn() }));
vi.mock('@/queryClient', () => ({ apiRequest: mocks.request }));
vi.mock('@/components/editor/bot/contexts/bot-logs-context', () => ({ useBotLogActions: () => ({ replaceLaunchLogs: mocks.replace }) }));
import { useTerminalLogsHydration } from './use-terminal-logs-hydration';
import { sameTerminalLogSnapshot } from './same-terminal-log-snapshot';
import { createBotLogStore } from '@/components/editor/bot/contexts/bot-log-store';

let store: ReturnType<typeof createBotLogStore>;
beforeEach(() => { store = createBotLogStore(); mocks.replace.mockImplementation(store.actions.replaceLaunchLogs); });

/** Создаёт строку с явным запуском и стабильным временем. */
const row = (launchId = 10, content = 'Строка запуска'): BotLog => ({ id: 1, projectId: 28, tokenId: 9,
  launchId, content, type: 'stdout', timestamp: new Date(500) });
afterEach(() => { cleanup(); vi.clearAllMocks(); vi.restoreAllMocks(); });

/** Монтирует настоящий query-хук с отдельным кэшем и управляемой перезагрузкой. */
function fixture() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } });
  /** Передаёт отдельный кэш тестируемому хуку. */
  const wrapper = ({ children }: { /** Содержимое тестового терминала. */ children: ReactNode }) =>
    <QueryClientProvider client={client}>{children}</QueryClientProvider>;
  const view = renderHook(({ tokenId }) => useTerminalLogsHydration({ projectId: 28, tokenId }), { initialProps: { tokenId: 9 }, wrapper });
  return { ...view, client, refresh: () => act(async () => {
    await client.refetchQueries({ queryKey: ['/api/projects', 28, 'tokens', 9, 'logs', 'current-launch'] });
  }) };
}

it('переиспользует преобразованные строки равного ответа без публикации нового снимка хранилища', async () => {
  mocks.request.mockResolvedValue([row()]);
  const view = fixture();
  await waitFor(() => expect(mocks.replace).toHaveBeenCalledTimes(1));
  const first = store.getSnapshot(), lines = mocks.replace.mock.calls[0][1];
  mocks.request.mockResolvedValue([row()]); await view.refresh();
  await waitFor(() => expect(mocks.replace).toHaveBeenCalledTimes(2));
  expect(mocks.replace.mock.lastCall?.[1]).toBe(lines);
  expect(store.getSnapshot()).toBe(first);
  mocks.request.mockResolvedValue([row(10, 'Исправлено')]); await view.refresh();
  await waitFor(() => expect(mocks.replace).toHaveBeenCalledTimes(3));
  const changedLines = mocks.replace.mock.lastCall?.[1];
  mocks.request.mockResolvedValue([row(11, 'Исправлено')]); await view.refresh();
  await waitFor(() => expect(mocks.replace).toHaveBeenCalledTimes(4));
  expect(mocks.replace.mock.lastCall?.[1]).not.toBe(changedLines);
});

it('передаёт время начала запроса для сохранения новых WS-строк, а пустой новый снимок очищает прошлый запуск', async () => {
  vi.spyOn(Date, 'now').mockReturnValue(1000);
  let resolve!: (entries: BotLog[]) => void;
  mocks.request.mockImplementationOnce(() => new Promise<BotLog[]>(done => { resolve = done; }));
  const view = fixture();
  await waitFor(() => expect(mocks.request).toHaveBeenCalledTimes(1));
  vi.mocked(Date.now).mockReturnValue(2000);
  await act(async () => { resolve([row()]); });
  await waitFor(() => expect(mocks.replace).toHaveBeenCalledTimes(1));
  expect(mocks.replace.mock.calls[0][2]).toBe(1000);
  mocks.request.mockResolvedValue([]); await view.refresh();
  await waitFor(() => expect(mocks.replace).toHaveBeenCalledTimes(2));
  expect(mocks.replace.mock.lastCall?.[1]).toEqual([]);
  const emptySnapshot = store.getSnapshot();
  vi.mocked(Date.now).mockReturnValue(3000);
  await view.refresh(); await waitFor(() => expect(mocks.replace).toHaveBeenCalledTimes(3));
  expect(store.getSnapshot()).toBe(emptySnapshot);
});

it('равный HTTP-ответ удаляет отсутствующую старую WS-строку, сохраняет пришедшую во время запроса и работает после clear', async () => {
  vi.spyOn(Date, 'now').mockReturnValue(1000);
  mocks.request.mockResolvedValue([row()]);
  const view = fixture(); await waitFor(() => expect(mocks.replace).toHaveBeenCalledTimes(1));
  store.actions.addLog('28-9', { id: 'old-ws', content: 'Не попала в БД', type: 'stdout', timestamp: new Date(1500) });
  let resolve!: (entries: BotLog[]) => void;
  mocks.request.mockImplementationOnce(() => new Promise<BotLog[]>(done => { resolve = done; }));
  vi.mocked(Date.now).mockReturnValue(2000);
  await act(async () => {
    const loading = view.client.refetchQueries({ queryKey: ['/api/projects', 28, 'tokens', 9, 'logs', 'current-launch'] });
    await Promise.resolve();
    store.actions.addLog('28-9', { id: 'new-ws', content: 'Во время запроса', type: 'stdout', timestamp: new Date(2500) });
    resolve([row()]); await loading;
  });
  await waitFor(() => expect(mocks.replace).toHaveBeenCalledTimes(2));
  expect(store.getLogs('28-9').map(line => line.id)).toEqual(['1', 'new-ws']);
  store.actions.clearLogs('28-9');
  vi.mocked(Date.now).mockReturnValue(3000);
  mocks.request.mockResolvedValue([row()]); await view.refresh();
  await waitFor(() => expect(store.getLogs('28-9').map(line => line.id)).toEqual(['1']));
});

it('не переносит дедупликацию между терминалами и учитывает порядок и идентификаторы строк', async () => {
  mocks.request.mockResolvedValue([row()]);
  const view = fixture(); await waitFor(() => expect(mocks.replace).toHaveBeenCalledTimes(1));
  view.rerender({ tokenId: 10 });
  await waitFor(() => expect(mocks.replace).toHaveBeenCalledTimes(2));
  expect(mocks.replace.mock.lastCall?.[0]).toBe('28-10');
  const a = row(), b = { ...row(), id: 2 };
  expect(sameTerminalLogSnapshot([a, b], [b, a])).toBe(false);
  expect(sameTerminalLogSnapshot([a], [{ ...a, launchId: 12 }])).toBe(false);
  expect(sameTerminalLogSnapshot([a], [{ ...a, type: 'stderr' }])).toBe(false);
});
