/** @fileoverview Текущий проект ограничивает Telegram getMe, сохраняя глобальные runtime-данные терминалов. */
import type { ReactNode } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { renderHook, waitFor } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
const request = vi.hoisted(() => vi.fn());
vi.mock('@/queryClient', () => ({ apiRequest: request }));
vi.mock('@/components/editor/header/hooks/use-telegram-auth', () => ({ useTelegramAuth: () => ({ user: null, sessionReady: true }) }));
import { useBotQueries } from './use-bot-queries';

it('получает профили только выбранного проекта и переключает профиль без потери глобальных токенов/статусов', async () => {
  request.mockImplementation(async (_method, url) => {
    if (url.startsWith('/api/projects?')) return [{ id: 12 }, { id: 28 }];
    const id = url.includes('/12/') ? 12 : 28;
    if (url.endsWith('/tokens')) return [{ id, projectId: id, botUsername: `saved_${id}` }];
    if (url.endsWith('/bot/statuses')) return { statuses: [{ tokenId: id, status: 'running' }] };
    return { id, username: `telegram_${id}`, first_name: `Бот ${id}`, photoUrl: `photo_${id}` };
  });
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  /** Даёт списку и глобальным терминалам один настоящий кэш. */
  function Wrapper({ children }: { /** Проверяемые потребители. */ children: ReactNode }) {
    return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
  }
  const terminals = renderHook(() => useBotQueries({ includeBotInfo: false }), { wrapper: Wrapper });
  const view = renderHook(({ projectId }) => useBotQueries({ botInfoProjectId: projectId }),
    { wrapper: Wrapper, initialProps: { projectId: 12 } });
  await waitFor(() => expect(view.result.current.allBotInfos[0]?.username).toBe('telegram_12'));
  await waitFor(() => expect(terminals.result.current.allBotStatuses).toHaveLength(2));
  expect(terminals.result.current.allTokensFlat).toHaveLength(2);
  expect(view.result.current.projects.map(project => project.id)).toEqual([12, 28]);
  expect(request.mock.calls.filter(([, url]) => url.includes('/28/bot/info'))).toHaveLength(0);
  view.rerender({ projectId: 28 });
  await waitFor(() => expect(view.result.current.allBotInfos[1]?.photoUrl).toBe('photo_28'));
  expect(view.result.current.allBotStatuses).toHaveLength(2);
  expect(request.mock.calls.filter(([, url]) => url.includes('/12/bot/info'))).toHaveLength(1);
  expect(request.mock.calls.filter(([, url]) => url.includes('/28/bot/info'))).toHaveLength(1);
  view.unmount(); terminals.unmount(); client.clear();
});
