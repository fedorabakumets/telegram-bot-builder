/** @fileoverview Проверки объединения live-событий и отложенного обновления без отмены текущего HTTP-запроса. */
import { QueryClient, QueryObserver } from '@tanstack/react-query';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { invalidateLiveQueries } from './invalidate-live-queries';
import { invalidateTokenMetadata } from '@/hooks/invalidate-token-metadata';
import { invalidateTokenRuntimeSettings } from '@/hooks/invalidate-token-runtime-settings';
import { invalidateBotStatusQueries } from '@/components/editor/bot/invalidate-bot-status-queries';

/** Клиенты освобождаются вместе с отложенными подписками после каждого теста. */
const clients: QueryClient[] = [];
beforeEach(() => vi.useFakeTimers());
afterEach(async () => {
  clients.splice(0).forEach(client => client.clear());
  await vi.advanceTimersByTimeAsync(121);
  vi.clearAllTimers();
  vi.useRealTimers();
});

/**
 * Создаёт кэш с активным наблюдателем и свежим исходным значением.
 * @param queryFn - Управляемая загрузка данных.
 * @returns Клиент, адрес и отписка наблюдателя.
 */
function activeQuery(queryFn = vi.fn(async () => 'fresh')) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity } } });
  clients.push(client);
  const key = ['/api/projects/12/tokens'];
  const observer = new QueryObserver(client, { queryKey: key, queryFn, initialData: 'old', staleTime: Infinity });
  const off = observer.subscribe(() => {});
  return { client, key, off, queryFn };
}

it('объединяет совпадающие области разных live-событий в одну загрузку', async () => {
  const { client, key, off, queryFn } = activeQuery();
  client.setQueryData(['/api/projects/99/tokens'], 'other-project');
  client.setQueryData(['/api/projects/12/bot/statuses'], 'inactive');
  for (let index = 0; index < 10; index++) {
    invalidateTokenMetadata(client, 12, 8);
    invalidateTokenRuntimeSettings(client, 12, 8);
    invalidateBotStatusQueries(client, 12, 8);
  }
  expect(client.getQueryState(key)?.isInvalidated).toBe(true);
  expect(queryFn).not.toHaveBeenCalled();
  await vi.advanceTimersByTimeAsync(121);
  expect(queryFn).toHaveBeenCalledTimes(1);
  expect(client.getQueryData(key)).toBe('fresh');
  expect(client.getQueryState(['/api/projects/99/tokens'])?.isInvalidated).toBe(false);
  expect(client.getQueryState(['/api/projects/12/bot/statuses'])?.isInvalidated).toBe(true);
  off();
});

it('не прерывает загрузку и обрабатывает события во время неё одним завершающим запросом', async () => {
  let resolveFirst: (value: string) => void = () => {};
  const first = new Promise<string>(resolve => { resolveFirst = resolve; });
  const queryFn = vi.fn(async () => 'after-event').mockImplementationOnce(() => first);
  const { client, key, off } = activeQuery(queryFn);
  const query = client.getQueryCache().find({ queryKey: key })!;
  const request = client.refetchQueries({ queryKey: key });
  const abort = vi.spyOn(query, 'cancel');
  for (let index = 0; index < 10; index++) invalidateLiveQueries(client, { queryKey: key });
  await vi.advanceTimersByTimeAsync(121);
  expect(queryFn).toHaveBeenCalledTimes(1);
  expect(abort).not.toHaveBeenCalled();
  resolveFirst('before-event');
  await request;
  await vi.advanceTimersByTimeAsync(121);
  expect(queryFn).toHaveBeenCalledTimes(2);
  expect(client.getQueryData(key)).toBe('after-event');
  off();
});

it('не загружает запрос после закрытия панели до истечения окна объединения', async () => {
  const { client, key, off, queryFn } = activeQuery();
  invalidateLiveQueries(client, { queryKey: key });
  off();
  await vi.advanceTimersByTimeAsync(121);
  expect(queryFn).not.toHaveBeenCalled();
  expect(client.getQueryState(key)?.isInvalidated).toBe(true);
});
