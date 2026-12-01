/** @fileoverview Регрессии отмены чтения API и неизменности явных мутаций и обработки HTTP 401. */
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { QueryFunctionContext } from '@tanstack/react-query';
import { apiRequest, getQueryFn, queryClient } from './queryClient';

afterEach(() => { vi.restoreAllMocks(); queryClient.clear(); });

/**
 * Создаёт полный контекст React Query без приведения неполной заглушки к рабочему типу.
 * @param queryKey - Ключ проверяемого запроса.
 * @param signal - Сигнал отмены чтения.
 * @returns Контекст запроса с обязательными клиентом и метаданными.
 */
function queryContext(queryKey: string[], signal = new AbortController().signal): QueryFunctionContext {
  return { queryKey, signal, client: queryClient, meta: undefined };
}

describe('общий транспорт API', () => {
  it('передаёт сигнал пользовательской queryFn через четвёртый аргумент apiRequest', async () => {
    const controller = new AbortController();
    const fetch = vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(Response.json({ ok: true }));
    await apiRequest('GET', '/api/projects/12/tokens', undefined, { signal: controller.signal });
    expect(fetch).toHaveBeenCalledWith('/api/projects/12/tokens', {
      method: 'GET', headers: {}, body: null, credentials: 'include', signal: controller.signal,
    });
  });
  it('передаёт сигнал отмены React Query в fetch', async () => {
    const controller = new AbortController();
    const fetch = vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(Response.json({ ok: true }));
    const fn = getQueryFn({ on401: 'throw' });
    await fn(queryContext(['/api/projects'], controller.signal));
    expect(fetch).toHaveBeenCalledWith('/api/projects', { credentials: 'include', signal: controller.signal });
  });
  it('сохраняет режим returnNull для неавторизованной сессии', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(new Response('', { status: 401 }));
    await expect(getQueryFn({ on401: 'returnNull' })(queryContext(['/api/auth/me'])))
      .resolves.toBeNull();
  });
  it('сохраняет HTTP-метаданные явного запроса и не включает повторы мутаций', async () => {
    const fetch = vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(Response.json({ message: 'Сбой' }, {
      status: 503, headers: { 'Retry-After': '5' },
    }));
    await expect(apiRequest('POST', '/api/projects', { name: 'Проект' }))
      .rejects.toMatchObject({ message: 'Сбой', status: 503, retryAfterMs: 5000 });
    expect(fetch).toHaveBeenCalledTimes(1);
    expect(queryClient.getDefaultOptions().mutations?.retry).toBe(false);
  });
});
