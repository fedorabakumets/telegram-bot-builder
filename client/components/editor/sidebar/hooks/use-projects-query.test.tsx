/** @fileoverview Проверки общего полного кэша проектов редактора и сайдбара без повторов при монтировании. */
import type { ReactNode } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react';
import { beforeEach, expect, it, vi } from 'vitest';
import { useProjectsQuery } from './use-projects-query';
const mocks = vi.hoisted(() => ({ request: vi.fn(), auth: { sessionReady: true, user: { id: 12 } } }));
vi.mock('@/queryClient', () => ({ apiRequest: mocks.request }));
vi.mock('@/components/editor/header/hooks/use-telegram-auth', () => ({ useTelegramAuth: () => mocks.auth }));

/**
 * Предоставляет общий кэш двум независимо смонтированным потребителям полного списка.
 * @returns Тестовый клиент и обёртка контекста.
 */
function setup() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  /** Объединяет наблюдателей под одним кэшем запросов. */
  function Wrapper({ children }: { /** Содержимое теста. */ children: ReactNode }) {
    return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
  }
  return { client, wrapper: Wrapper };
}
beforeEach(() => {
  vi.clearAllMocks();
  mocks.auth.sessionReady = true;
  mocks.auth.user = { id: 12 };
  mocks.request.mockImplementation(async (_method, url) => [{
    id: url.endsWith('true') ? 99 : 28, name: 'Проект', revision: 17,
    isArchivedForMe: url.endsWith('true'), data: { sheets: [{ id: 'sheet', nodes: [{ id: 'node' }] }] },
  }]);
});

it('редактор и сайдбар загружают полный снимок один раз и сохраняют данные листов и ревизию', async () => {
  const { client, wrapper } = setup();
  const editor = renderHook(() => useProjectsQuery(false), { wrapper });
  await waitFor(() => expect(editor.result.current.projects).toHaveLength(1));
  const sidebar = renderHook(() => useProjectsQuery(false), { wrapper });
  await waitFor(() => expect(sidebar.result.current.projects).toHaveLength(1));
  expect(mocks.request).toHaveBeenCalledTimes(1);
  expect(mocks.request).toHaveBeenCalledWith('GET', '/api/projects?archived=false', undefined, { signal: expect.any(AbortSignal) });
  expect(sidebar.result.current.projects).toBe(editor.result.current.projects);
  expect(sidebar.result.current.projects[0]).toMatchObject({ revision: 17, data: { sheets: [{ nodes: [{ id: 'node' }] }] } });
  editor.unmount(); sidebar.unmount(); client.clear();
});
it('ожидает сессию и не запускает повторный refetch-эффект после её готовности', async () => {
  mocks.auth.sessionReady = false;
  const { client, wrapper } = setup();
  const hook = renderHook(() => useProjectsQuery(), { wrapper });
  expect(mocks.request).not.toHaveBeenCalled();
  mocks.auth.sessionReady = true;
  hook.rerender();
  await waitFor(() => expect(hook.result.current.projects).toHaveLength(1));
  expect(mocks.request).toHaveBeenCalledTimes(1);
  hook.unmount(); client.clear();
});
it('разделяет архив и пользователей, а явная инвалидация обновляет общий активный список', async () => {
  const { client, wrapper } = setup();
  const active = renderHook(() => useProjectsQuery(false), { wrapper });
  const archived = renderHook(() => useProjectsQuery(true), { wrapper });
  await waitFor(() => expect(archived.result.current.projects[0]?.id).toBe(99));
  expect(active.result.current.projects[0]?.id).toBe(28);
  expect(mocks.request).toHaveBeenCalledTimes(2);
  await act(async () => { await client.invalidateQueries({ queryKey: ['/api/projects', 12, 'active'] }); });
  expect(mocks.request).toHaveBeenCalledTimes(3);
  expect(client.getQueryData(['/api/projects', 77, 'active'])).toBeUndefined();
  mocks.auth.user = { id: 77 };
  mocks.request.mockResolvedValueOnce([{ id: 77, name: 'Проект другого пользователя', data: { nodes: [] } }]);
  active.rerender();
  await waitFor(() => expect(active.result.current.projects[0]?.id).toBe(77));
  expect(mocks.request).toHaveBeenCalledTimes(4);
  expect(client.getQueryData(['/api/projects', 12, 'active'])).toMatchObject([{ id: 28 }]);
  active.unmount(); archived.unmount(); client.clear();
});
