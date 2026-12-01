/** @fileoverview Проверки статусов HTTP, ограничений повторов и корректного ожидания Retry-After. */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { HttpResponseError, parseRetryAfter, throwIfResNotOk } from './http-response-error';
import { queryRetryDelay, shouldRetryQuery } from './query-retry-policy';

/**
 * Создаёт ошибку API без цифр статуса в пользовательском сообщении.
 * @param status - Проверяемый HTTP-статус.
 * @param retryAfter - Необязательная рекомендация сервера.
 * @returns Ошибка с транспортными метаданными.
 */
function error(status: number, retryAfter?: string): HttpResponseError {
  return new HttpResponseError(new Response('', { status, headers: retryAfter ? { 'Retry-After': retryAfter } : {} }),
    { message: 'Сервис временно недоступен' });
}
afterEach(() => vi.restoreAllMocks());

describe('метаданные HTTP-ошибки', () => {
  it('сохраняет статус и задержку вопреки полям тела ответа', async () => {
    const response = Response.json({ message: 'Перегрузка', code: 'BUSY', status: 200, retryAfterMs: 0 }, {
      status: 503, headers: { 'Retry-After': '5' },
    });
    await expect(throwIfResNotOk(response)).rejects.toMatchObject({
      message: 'Перегрузка', code: 'BUSY', status: 503, retryAfterMs: 5000,
    });
  });
  it('сохраняет статус ответа прокси, даже когда вместо JSON пришёл HTML', async () => {
    await expect(throwIfResNotOk(new Response('<html>Bad gateway</html>', { status: 502 })))
      .rejects.toMatchObject({ status: 502, retryAfterMs: null });
  });
  it('понимает секунды и HTTP-дату, не принимает отрицательные задержки', () => {
    const now = Date.parse('2026-12-01T13:00:00Z');
    expect(parseRetryAfter('Wed, 01 Dec 2026 13:00:05 GMT', now)).toBe(5000);
    expect(parseRetryAfter('5')).toBe(5000);
    expect(parseRetryAfter('Tue, 01 Dec 2026 12:59:55 GMT', now)).toBe(0);
    expect(parseRetryAfter('-1')).toBeNull();
    expect(parseRetryAfter('invalid')).toBeNull();
  });
});

describe('повторы чтения', () => {
  it.each([429, 500, 502, 503, 504])('повторяет временный %s независимо от текста только три раза', status => {
    expect(shouldRetryQuery(2, error(status))).toBe(true);
    expect(shouldRetryQuery(3, error(status))).toBe(false);
  });
  it.each([400, 401, 403, 404, 422])('не повторяет постоянный отказ %s', status => {
    expect(shouldRetryQuery(0, error(status))).toBe(false);
  });
  it('повторяет сетевой сбой, но не отмену пользователем', () => {
    expect(shouldRetryQuery(2, new TypeError('Failed to fetch'))).toBe(true);
    expect(shouldRetryQuery(3, new TypeError('Failed to fetch'))).toBe(false);
    expect(shouldRetryQuery(0, new DOMException('Отмена', 'AbortError'))).toBe(false);
  });
  it('соблюдает Retry-After и прекращает автоматический повтор при долгой паузе', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0);
    expect(queryRetryDelay(0, error(503, '5'))).toBe(5000);
    expect(shouldRetryQuery(0, error(503, '120'))).toBe(false);
  });
  it('рассинхронизирует клиенты и ограничивает экспоненциальную задержку', () => {
    const random = vi.spyOn(Math, 'random').mockReturnValueOnce(0).mockReturnValueOnce(1).mockReturnValue(1);
    expect(queryRetryDelay(0, error(502))).toBe(750);
    expect(queryRetryDelay(0, error(502))).toBe(1250);
    expect(queryRetryDelay(100, error(502))).toBeLessThanOrEqual(60_000);
    expect(random).toHaveBeenCalledTimes(3);
  });
});
