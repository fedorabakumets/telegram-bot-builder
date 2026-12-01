/** @fileoverview Проверки совместного использования снимков между несколькими панелями ботов. */
import type { ReactNode } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { renderHook, waitFor } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
const request = vi.hoisted(() => vi.fn());
vi.mock('@/queryClient', () => ({ apiRequest: request }));
vi.mock('@/components/editor/header/hooks/use-telegram-auth', () => ({ useTelegramAuth: () => ({ user: null, sessionReady: true }) }));
import { useBotQueries } from './use-bot-queries';

it('новая панель не повторяет свежие запросы и сохраняет ссылки данных при ререндере', async () => {
  request.mockImplementation(async (_method, url) => {
    if (url === '/api/projects?archived=false') return [{ id: 12 }];
    if (url.endsWith('/tokens')) return [{ id: 8, projectId: 12 }];
    if (url.endsWith('/bot/statuses')) return { statuses: [{ tokenId: 8, status: 'running' }] };
    throw new Error('Неожиданный запрос');
  });
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, staleTime: 30000 } } });
  /** Предоставляет общий кэш двум независимо смонтированным панелям. */
  function Wrapper({ children }: { /** Содержимое теста. */ children: ReactNode }) {
    return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
  }
  const first = renderHook(() => useBotQueries({ includeBotInfo: false }), { wrapper: Wrapper });
  await waitFor(() => expect(first.result.current.allBotStatuses).toHaveLength(1));
  const tokens = first.result.current.allTokensFlat;
  const statuses = first.result.current.allBotStatuses;
  const calls = request.mock.calls.length;
  const second = renderHook(() => useBotQueries({ includeBotInfo: false }), { wrapper: Wrapper });
  await waitFor(() => expect(second.result.current.allBotStatuses).toHaveLength(1));
  first.rerender();
  expect(request.mock.calls.length).toBe(calls);
  expect(first.result.current.allTokensFlat).toBe(tokens);
  expect(first.result.current.allBotStatuses).toBe(statuses);
  first.unmount(); second.unmount(); client.clear();
});

it('передаёт отмену наблюдателя незавершённой загрузке токенов', async () => {
  let tokenSignal: AbortSignal | undefined;
  request.mockImplementation(async (_method, url, _data, options) => {
    if (url === '/api/projects?archived=false') return [{ id: 12 }];
    if (url.endsWith('/tokens')) {
      tokenSignal = options.signal;
      return new Promise((_resolve, reject) => tokenSignal!.addEventListener('abort', () => reject(new DOMException('Отмена', 'AbortError'))));
    }
    return { statuses: [] };
  });
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  /** Предоставляет изолированный кэш проверки отмены. */
  function Wrapper({ children }: { /** Содержимое теста. */ children: ReactNode }) {
    return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
  }
  const hook = renderHook(() => useBotQueries({ includeBotInfo: false }), { wrapper: Wrapper });
  await waitFor(() => expect(tokenSignal).toBeDefined());
  hook.unmount();
  expect(tokenSignal?.aborted).toBe(true);
  client.clear();
});
