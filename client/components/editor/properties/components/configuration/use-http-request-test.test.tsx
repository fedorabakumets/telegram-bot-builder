/** @fileoverview Проверки явного запуска, отмены и изоляции последнего тестового ответа HTTP-ноды. */
import type { PropsWithChildren } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, cleanup, renderHook } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { nodeSchema } from '@shared/schema/tables/node-schema';
import { AUTH_ME_QUERY_KEY } from '@/components/editor/header/hooks/use-auth-me-query';
import { watchCollectionSession } from '@/utils/collection-session-cache';
import { useHttpRequestTest } from './use-http-request-test';

const data = nodeSchema.parse({ id: 'api', type: 'http_request', position: { x: 0, y: 0 }, data: { httpRequestUrl: '/items/{item}' } }).data;
const received = { status: 404, durationMs: 42, format: 'json', body: { found: false }, capturedAt: '2026-01-02T03:04:05.000Z' };
afterEach(() => { cleanup(); vi.clearAllMocks(); });

/** Монтирует обработчик на отдельном клиенте и проекте без сервера. */
function open() {
  const cache = new QueryClient();
  const wrapper = ({ children }: PropsWithChildren) => <QueryClientProvider client={cache}>{children}</QueryClientProvider>;
  const view = renderHook(({ projectId, nodeId }) => useHttpRequestTest(projectId, nodeId),
    { initialProps: { projectId: 7, nodeId: 'api' }, wrapper });
  return { ...view, cache };
}

/** Задерживает ответ независимо от сигнала, имитируя завершение уже отменённого транспорта. */
function delayResponse() {
  let finish!: (response: Response) => void;
  const promise = new Promise<Response>(resolve => { finish = resolve; });
  vi.mocked(fetch).mockReturnValueOnce(promise);
  return finish;
}

it('дважды нажимает кнопку в одном событии, делает один POST и сохраняет полученный HTTP 404 как результат', async () => {
  const finish = delayResponse();
  const { result } = open();
  const input = { data, variables: { item: 'яблоко' }, tokenId: 8 };
  expect(fetch).not.toHaveBeenCalled();
  let first!: ReturnType<typeof result.current.run>;
  await act(async () => { first = result.current.run(input); expect(await result.current.run(input)).toBeUndefined(); });
  expect(result.current.pending).toBe(true);
  expect(fetch).toHaveBeenCalledOnce();
  const [endpoint, request] = vi.mocked(fetch).mock.calls[0];
  expect(endpoint).toBe('/api/projects/7/http-request-test');
  expect(request).toMatchObject({ method: 'POST', credentials: 'include' });
  expect(JSON.parse(String(request?.body))).toEqual({ nodeId: 'api', ...input });
  await act(async () => { finish(Response.json(received)); expect(await first).toEqual(received); });
  expect(result.current).toMatchObject({ pending: false, error: null, result: received });
  vi.mocked(fetch).mockResolvedValueOnce(Response.json({ message: 'Bearer sensitive-test-value' }, { status: 403 }));
  await act(async () => { expect(await result.current.run({ data })).toBeUndefined(); });
  expect(result.current.result).toEqual(received);
  expect(result.current.error).toBeTruthy();
  expect(result.current.error).not.toContain('sensitive-test-value');
  vi.mocked(fetch).mockResolvedValueOnce(Response.json({ code: 'MISSING_TEST_VARIABLE', message: 'sensitive-test-value' }, { status: 400 }));
  await act(async () => { await result.current.run({ data }); });
  expect(result.current.error).toBe('Заполните тестовые значения переменных запроса.');
  expect(result.current.result).toEqual(received);
  act(() => result.current.reset());
  expect(result.current).toMatchObject({ result: null, error: null, pending: false });
});

it.each([{ projectId: 7, nodeId: 'other' }, { projectId: 8, nodeId: 'api' }])(
  'не переносит поздний ответ после перехода к $projectId/$nodeId и не запускает старую кнопку', async next => {
    const finish = delayResponse();
    const { result, rerender } = open();
    const oldRun = result.current.run;
    let first!: ReturnType<typeof oldRun>;
    act(() => { first = oldRun({ data }); });
    const signal = vi.mocked(fetch).mock.calls[0][1]?.signal;
    rerender(next);
    expect(signal?.aborted).toBe(true);
    await act(async () => { finish(Response.json(received)); expect(await first).toBeUndefined(); expect(await oldRun({ data })).toBeUndefined(); });
    expect(fetch).toHaveBeenCalledOnce();
    expect(result.current).toMatchObject({ pending: false, result: null, error: null });
  },
);

it('сохраняет предыдущий ответ при отмене и сбрасывает его при смене аккаунта', async () => {
  const { result, cache } = open();
  const stop = watchCollectionSession(cache);
  vi.mocked(fetch).mockResolvedValueOnce(Response.json(received));
  await act(async () => { await result.current.run({ data }); });
  const finish = delayResponse();
  let pending!: ReturnType<typeof result.current.run>;
  act(() => { pending = result.current.run({ data }); result.current.cancel(); });
  expect(result.current).toMatchObject({ pending: false, error: null, result: received });
  await act(async () => { finish(Response.json({ ...received, status: 200 })); expect(await pending).toBeUndefined(); });
  act(() => { cache.setQueryData(AUTH_ME_QUERY_KEY, { id: 2 }); });
  expect(result.current).toMatchObject({ pending: false, result: null, error: null });
  stop();
});
