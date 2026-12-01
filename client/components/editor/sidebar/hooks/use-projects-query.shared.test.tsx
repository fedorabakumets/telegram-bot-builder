/** @fileoverview Единый полный запрос проектов для редактора, сайдбара и глобальных терминалов. */
import type { ReactNode } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { renderHook, waitFor } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { useProjectsQuery } from './use-projects-query';
import { useBotQueries } from '@/components/editor/bot/hooks/use-bot-queries';
const request = vi.hoisted(() => vi.fn());
vi.mock('@/queryClient', () => ({ apiRequest: request }));
vi.mock('@/components/editor/header/hooks/use-telegram-auth', () => ({
  useTelegramAuth: () => ({ sessionReady: true, user: { id: 12 } }),
}));

it('три потребителя используют один GET полного списка, сохраняя глобальную регистрацию ботов', async () => {
  request.mockImplementation(async (_method, url) => {
    if (url === '/api/projects?archived=false') return [{ id: 28, name: 'Проект', revision: 5, data: { nodes: [] } }];
    if (url === '/api/projects/28/tokens') return [{ id: 8, projectId: 28, isActive: 1 }];
    if (url === '/api/projects/28/bot/statuses') return { statuses: [{ tokenId: 8, status: 'running' }] };
    throw new Error(`Неожиданный запрос ${url}`);
  });
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  /** Общий провайдер кэша экрана редактора и глобального обработчика терминалов. */
  function Wrapper({ children }: { /** Содержимое теста. */ children: ReactNode }) {
    return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
  }
  const hook = renderHook(() => ({
    editor: useProjectsQuery(false), sidebar: useProjectsQuery(false), bots: useBotQueries({ includeBotInfo: false }),
  }), { wrapper: Wrapper });
  await waitFor(() => expect(hook.result.current.bots.allBotStatuses).toHaveLength(1));
  expect(request.mock.calls.filter(([, url]) => url === '/api/projects?archived=false')).toHaveLength(1);
  expect(request.mock.calls.filter(([, url]) => url === '/api/projects')).toHaveLength(0);
  expect(hook.result.current.editor.projects).toBe(hook.result.current.sidebar.projects);
  expect(hook.result.current.editor.projects).toBe(hook.result.current.bots.projects);
  expect(hook.result.current.bots.allTokensFlat[0]).toMatchObject({ id: 8, projectId: 28 });
  expect(hook.result.current.bots.projects[0]).toMatchObject({ revision: 5, data: { nodes: [] } });
  hook.unmount(); client.clear();
});
