/** @fileoverview Настоящие наблюдатели ботов пропускают пустые проекты, но сохраняют глобальные терминалы и ошибки токенов. */
import type { ReactNode } from 'react';
import { act, cleanup, renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { afterEach, expect, it, vi } from 'vitest';
const request = vi.hoisted(() => vi.fn());
vi.mock('@/queryClient', () => ({ apiRequest: request }));
vi.mock('@/components/editor/header/hooks/use-telegram-auth', () => ({ useTelegramAuth: () => ({ user: null, sessionReady: true }) }));
import { useBotQueries } from './use-bot-queries';

afterEach(() => { cleanup(); request.mockReset(); });

/**
 * Предоставляет изолированный общий кэш двум потребителям списка.
 * @returns Настоящий React Query и wrapper без сетевого доступа.
 */
function fixture() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  /** Подключает потребителей к одному кэшу, как глобальные терминалы и список. */
  function Wrapper({ children }: { /** Проверяемые компоненты. */ children: ReactNode }) {
    return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
  }
  return { client, Wrapper };
}

it('не читает статус пустого проекта даже при ручном refresh и включает его после появления токена', async () => {
  request.mockImplementation(async (_method, url) => {
    if (url.startsWith('/api/projects?')) return [{ id: 12 }, { id: 28 }];
    if (url === '/api/projects/12/tokens') return [];
    if (url === '/api/projects/28/tokens') return [{ id: 9, projectId: 28 }];
    return { statuses: [{ tokenId: url.includes('/12/') ? 8 : 9, status: 'running' }] };
  });
  const { client, Wrapper } = fixture();
  const view = renderHook(() => useBotQueries({ includeBotInfo: false }), { wrapper: Wrapper });
  await waitFor(() => expect(view.result.current.allBotStatuses).toHaveLength(1));
  expect(view.result.current.projects).toHaveLength(2);
  expect(view.result.current.allTokens).toHaveLength(2);
  act(() => view.result.current.refetchStatuses());
  expect(request.mock.calls.some(([, url]) => url === '/api/projects/12/bot/statuses')).toBe(false);
  act(() => client.setQueryData(['/api/projects/12/tokens'], [{ id: 8, projectId: 12 }]));
  await waitFor(() => expect(view.result.current.allBotStatuses).toHaveLength(2));
  view.unmount(); client.clear();
});

it('не считает ошибку получения токенов доказательством пустого проекта', async () => {
  request.mockImplementation(async (_method, url) => {
    if (url.startsWith('/api/projects?')) return [{ id: 12 }];
    if (url.endsWith('/tokens')) throw new Error('Временный отказ');
    return { statuses: [{ tokenId: 8, status: 'running' }] };
  });
  const { client, Wrapper } = fixture();
  const view = renderHook(() => useBotQueries({ includeBotInfo: false }), { wrapper: Wrapper });
  await waitFor(() => expect(view.result.current.allBotStatuses).toHaveLength(1));
  expect(request.mock.calls.some(([, url]) => url.endsWith('/bot/statuses'))).toBe(true);
  view.unmount(); client.clear();
});

it('два потребителя делят четыре runtime-слота и два отдельных слота Telegram для всех проектов', async () => {
  let active = 0; let peak = 0; let runtime = 0; let info = 0; let peakRuntime = 0; let peakInfo = 0;
  request.mockImplementation(async (_method, url) => {
    if (url.startsWith('/api/projects?')) return Array.from({ length: 10 }, (_, index) => ({ id: index + 1 }));
    active++; peak = Math.max(peak, active);
    const profile = url.includes('/bot/info');
    if (profile) { info++; peakInfo = Math.max(peakInfo, info); }
    else { runtime++; peakRuntime = Math.max(peakRuntime, runtime); }
    try {
      await new Promise(resolve => setTimeout(resolve, 2));
      const id = Number(url.match(/projects\/(\d+)/)?.[1]);
      if (url.endsWith('/tokens')) return [{ id, projectId: id }];
      if (url.endsWith('/bot/statuses')) return { statuses: [{ tokenId: id, status: 'running' }] };
      return { id, username: `bot_${id}`, first_name: `Бот ${id}` };
    } finally { active--; if (profile) info--; else runtime--; }
  });
  const { client, Wrapper } = fixture();
  const global = renderHook(() => useBotQueries({ includeBotInfo: false }), { wrapper: Wrapper });
  const panel = renderHook(() => useBotQueries(), { wrapper: Wrapper });
  await waitFor(() => expect(panel.result.current.allBotInfos.filter(Boolean)).toHaveLength(10));
  expect(panel.result.current.allBotStatuses).toHaveLength(10);
  expect(global.result.current.allTokensFlat).toHaveLength(10);
  expect(peak).toBeLessThanOrEqual(6);
  expect(peakRuntime).toBeLessThanOrEqual(4); expect(peakInfo).toBeLessThanOrEqual(2);
  expect(request.mock.calls.filter(([, url]) => url.endsWith('/tokens'))).toHaveLength(10);
  global.unmount(); panel.unmount(); client.clear();
});

it('два незавершённых getMe не блокируют повторное получение runtime-статусов', async () => {
  let activeInfo = 0;
  request.mockImplementation(async (_method, url, _data, options) => {
    if (url.startsWith('/api/projects?')) return [{ id: 12 }, { id: 28 }];
    const id = url.includes('/12/') ? 12 : 28;
    if (url.endsWith('/tokens')) return [{ id, projectId: id }];
    if (url.endsWith('/bot/statuses')) return { statuses: [{ tokenId: id, status: 'running' }] };
    activeInfo++;
    try {
      return await new Promise<never>((_resolve, reject) => options.signal.addEventListener('abort',
        () => reject(new DOMException('Отмена', 'AbortError')), { once: true }));
    } finally { activeInfo--; }
  });
  const { client, Wrapper } = fixture();
  const view = renderHook(() => useBotQueries(), { wrapper: Wrapper });
  await waitFor(() => expect(activeInfo).toBe(2));
  await waitFor(() => expect(view.result.current.allBotStatuses).toHaveLength(2));
  const before = request.mock.calls.filter(([, url]) => url.endsWith('/bot/statuses')).length;
  act(() => view.result.current.refetchStatuses());
  await waitFor(() => expect(request.mock.calls.filter(([, url]) => url.endsWith('/bot/statuses')).length).toBe(before + 2));
  expect(activeInfo).toBe(2);
  view.unmount(); client.clear();
  await waitFor(() => expect(activeInfo).toBe(0));
});
