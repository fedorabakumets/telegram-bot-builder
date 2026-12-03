/** @fileoverview Проверка изоляции кэша коллекций при изменении пользователя в одной или соседней вкладке. */
import { QueryClientProvider, QueryObserver } from '@tanstack/react-query';
import { act, cleanup, renderHook, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, expect, it, vi } from 'vitest';
import { queryClient } from '@/queryClient';
import { useTelegramAuth } from './use-telegram-auth';
import { AUTH_ME_QUERY_KEY } from './use-auth-me-query';

const list = '/api/projects/42/api-collections';
const item = list + '/collection';
const operation = item + '/operation?method=POST&path=%2FsendMessage';
const lookup = [list, 'operation-guide-by-title', 'API', 'POST', '/sendMessage', [operation]];
const keys = [[list], [item], [operation], lookup];

/** Монтирует настоящие обработчики смены пользователя, включая подписку на события соседних вкладок. */
const wrapper = ({ children }: { /** Содержимое теста. */ children: ReactNode }) =>
  <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>;

afterEach(() => { cleanup(); queryClient.clear(); localStorage.clear(); vi.unstubAllGlobals(); });

it('при смене личности убирает даже свежую справку, обычное обновление данных профиля её сохраняет', async () => {
  vi.stubGlobal('fetch', vi.fn(async () => Response.json({ success: true })));
  queryClient.setQueryData(AUTH_ME_QUERY_KEY, { id: 1, firstName: 'Первый' });
  const { result } = renderHook(() => useTelegramAuth(), { wrapper });
  const other = ['/api/projects/42/public-setting'];
  queryClient.setQueryData(other, 'другой ресурс');
  for (const key of keys) queryClient.setQueryData(key, 'данные первого');
  const active = new QueryObserver(queryClient, { queryKey: [operation], staleTime: 60_000,
    queryFn: () => Promise.resolve('данные второго') });
  const unsubscribe = active.subscribe(() => {});
  try {
    act(() => { window.dispatchEvent(new StorageEvent('storage', { key: 'telegramUser',
      newValue: JSON.stringify({ id: 1, firstName: 'Новое имя' }) })); });
    for (const key of keys) expect(queryClient.getQueryData(key)).toBe('данные первого');
    act(() => { window.dispatchEvent(new StorageEvent('storage', { key: 'telegramUser',
      newValue: JSON.stringify({ id: 2, firstName: 'Второй' }) })); });
    expect(active.getCurrentResult().data).not.toBe('данные первого');
    for (const key of keys) expect(queryClient.getQueryData(key)).not.toBe('данные первого');
    expect(queryClient.getQueryData(other)).toBe('другой ресурс');
    await waitFor(() => expect(active.getCurrentResult().data).toBe('данные второго'));
  } finally { unsubscribe(); }
  await act(async () => { await result.current.logout(); });
  expect(queryClient.getQueryData([operation])).toBeUndefined();
  queryClient.setQueryData([list], 'данные до входа');
  await act(async () => { await result.current.acceptSession({ id: 3, firstName: 'Третий' }); });
  expect(queryClient.getQueryData([list])).toBeUndefined();
  queryClient.setQueryData([item], 'данные третьего');
  act(() => { window.dispatchEvent(new StorageEvent('storage', { key: 'telegramUser', newValue: null })); });
  expect(queryClient.getQueryData([item])).toBeUndefined();
});
