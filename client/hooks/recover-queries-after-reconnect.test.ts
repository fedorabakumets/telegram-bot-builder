/** @fileoverview Проверки ограниченной очереди реконнекта с настоящими наблюдателями React Query. */
import { QueryClient, QueryObserver, type QueryFunction } from '@tanstack/react-query';
import { afterEach, expect, it, vi } from 'vitest';
import { isReconnectQuery, recoverQueriesAfterReconnect } from './recover-queries-after-reconnect';

/** Подписки и клиенты, освобождаемые после каждой проверки. */
const cleanup: Array<() => void> = [];

/**
 * Создаёт кэш без автоматических повторов и скрытых сетевых обращений.
 * @returns Изолированный клиент с ручным управлением свежестью снимков.
 */
function createClient(): QueryClient {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, staleTime: Infinity, gcTime: Infinity } } });
  cleanup.push(() => client.clear());
  return client;
}

/**
 * Подключает активный запрос с уже загруженным снимком.
 * @param client - Клиент кэша теста.
 * @param key - Проверяемый адрес API.
 * @param queryFn - Управляемая загрузка нового снимка.
 */
function activate(client: QueryClient, key: string, queryFn: QueryFunction<number>): void {
  client.setQueryData([key], 0);
  const observer = new QueryObserver(client, { queryKey: [key], queryFn });
  cleanup.push(observer.subscribe(() => {}));
}

/**
 * Создаёт вручную завершаемый запрос для проверки параллелизма.
 * @returns Обещание результата и функция его завершения.
 */
function deferred() {
  let resolve!: (value: number) => void;
  const promise = new Promise<number>(done => { resolve = done; });
  return { promise, resolve };
}

afterEach(() => { cleanup.splice(0).reverse().forEach(dispose => dispose()); });

it('покрывает метаданные, статусы, настройки и истории, сохраняя изоляцию остальных запросов', () => {
  const included = ['/api/projects', '/api/projects/12/tokens', '/api/projects/12/tokens/list',
    '/api/projects/12/bot/info', '/api/projects/12/bot/statuses', '/api/tokens/8/bot-status',
    '/api/projects/12/tokens/8/env-variables', '/api/projects/12/tokens/8/runtime-settings',
    '/api/projects/12/tokens/8/settings', '/api/projects/12/bot/runtime-defaults',
    '/api/projects/12/bot/launch-default', '/api/projects/12/bot/setting-defaults', 'launch-history'];
  included.forEach(key => expect(isReconnectQuery([key])).toBe(true));
  ['/api/projects/12/tokens/8/logs', '/api/templates', '/api/projects/12/messages', 'analytics-v2']
    .forEach(key => expect(isReconnectQuery([key])).toBe(false));
});

it('объединяет реконнекты и запускает не больше трёх новых запросов одновременно', async () => {
  const client = createClient();
  const requests = Array.from({ length: 7 }, deferred);
  const calls = vi.fn();
  requests.forEach((request, index) => activate(client, `/api/projects/${index + 1}/tokens`, () => {
    calls(index);
    return request.promise;
  }));
  const first = recoverQueriesAfterReconnect(client);
  expect(recoverQueriesAfterReconnect(client)).toBe(first);
  await vi.waitFor(() => expect(calls).toHaveBeenCalledTimes(3));
  requests.slice(0, 3).forEach(request => request.resolve(1));
  await vi.waitFor(() => expect(calls).toHaveBeenCalledTimes(6));
  requests.slice(3, 6).forEach(request => request.resolve(1));
  await vi.waitFor(() => expect(calls).toHaveBeenCalledTimes(7));
  requests[6].resolve(1);
  await first;
  expect(calls.mock.calls.map(([index]) => index)).toEqual([0, 1, 2, 3, 4, 5, 6]);
});

it('помечает закрытые панели устаревшими без загрузки и не затрагивает посторонние снимки', async () => {
  const client = createClient();
  const load = vi.fn(async () => 1);
  await client.fetchQuery({ queryKey: ['/api/projects/99/tokens'], queryFn: load });
  client.setQueryData(['/api/templates'], []);
  await recoverQueriesAfterReconnect(client);
  expect(load).toHaveBeenCalledTimes(1);
  expect(client.getQueryState(['/api/projects/99/tokens'])?.isInvalidated).toBe(true);
  expect(client.getQueryState(['/api/templates'])?.isInvalidated).toBe(false);
});

it('дожидается начавшейся загрузки без отмены сигнала и повторного HTTP-запроса', async () => {
  const client = createClient();
  const request = deferred();
  let signal: AbortSignal | undefined;
  const load = vi.fn(({ signal: current }: { /** Сигнал текущего HTTP-запроса. */ signal: AbortSignal }) => {
    signal = current;
    return request.promise;
  });
  activate(client, '/api/projects/12/tokens', load);
  const initial = client.refetchQueries({ queryKey: ['/api/projects/12/tokens'] });
  const recovery = recoverQueriesAfterReconnect(client);
  await vi.waitFor(() => expect(load).toHaveBeenCalledTimes(1));
  expect(signal?.aborted).toBe(false);
  request.resolve(1);
  await Promise.all([initial, recovery]);
  expect(load).toHaveBeenCalledTimes(1);
  expect(client.getQueryData(['/api/projects/12/tokens'])).toBe(1);
});
