/** @fileoverview Ограниченные повторы чтения API с задержкой сервера и рассинхронизацией клиентов. */
import { HttpResponseError } from './http-response-error';

/** Статусы, при которых повтор чтения может восстановиться без действий пользователя. */
const TRANSIENT_STATUSES = new Set([429, 500, 502, 503, 504]);
/** Максимальное ожидание автоматического повтора; более долгую рекомендацию не нарушаем. */
const MAX_DELAY_MS = 60_000;

/**
 * Ограничивает повторы временных отказов и исключает отменённые запросы и ошибки доступа.
 * @param failureCount - Число уже выполненных повторов.
 * @param error - Ошибка транспорта или прикладного запроса.
 * @returns Нужно ли повторить чтение.
 */
export function shouldRetryQuery(failureCount: number, error: unknown): boolean {
  const name = error && typeof error === 'object' && 'name' in error ? error.name : undefined;
  if (name === 'AbortError') return false;
  if (error instanceof HttpResponseError) {
    return TRANSIENT_STATUSES.has(error.status) && failureCount < 3
      && (error.retryAfterMs === null || error.retryAfterMs <= MAX_DELAY_MS);
  }
  if (error instanceof TypeError || name === 'TypeError' || name === 'NetworkError') return failureCount < 3;
  return failureCount < 1;
}

/**
 * Выбирает экспоненциальную задержку со случайным разбросом и нижней границей Retry-After.
 * @param attemptIndex - Номер повтора с нуля.
 * @param error - Причина отказа с возможной рекомендацией сервера.
 * @returns Ограниченная задержка до следующего чтения в миллисекундах.
 */
export function queryRetryDelay(attemptIndex: number, error: unknown): number {
  const base = Math.min(1000 * 2 ** attemptIndex, 30_000);
  const jittered = Math.round(base * (0.75 + Math.random() * 0.5));
  const recommended = error instanceof HttpResponseError ? error.retryAfterMs ?? 0 : 0;
  return Math.min(MAX_DELAY_MS, Math.max(jittered, recommended));
}
