/** @fileoverview Безопасный временный отказ API при перегрузке или разрыве соединения PostgreSQL. */
import type { Response } from 'express';

/** Известные временные отказы транспорта и сервера PostgreSQL. */
const TEMPORARY_CODES = new Set(['ECONNRESET', 'ECONNREFUSED', 'ETIMEDOUT', 'EPIPE', 'ENETUNREACH',
  'EHOSTUNREACH', 'EAI_AGAIN', '53300', '57P01', '57P02', '57P03']);

/**
 * Проверяет также cause обёртки Drizzle, не принимая любой SQL-сбой за временный.
 * @param error - Ошибка драйвера либо обёртка запроса.
 * @returns Признак временной недоступности БД или исчерпания её пула.
 */
export function isTemporaryDatabaseError(error: unknown): boolean {
  const seen = new Set<unknown>();
  let current = error;
  while (current && typeof current === 'object' && !seen.has(current) && seen.size < 8) {
    seen.add(current);
    const item = current as { /** Код драйвера. */ code?: unknown; /** Сообщение драйвера. */ message?: unknown; /** Первопричина ORM. */ cause?: unknown };
    if (typeof item.code === 'string' && (TEMPORARY_CODES.has(item.code) || /^08[A-Z0-9]{3}$/.test(item.code))) return true;
    if (typeof item.message === 'string' && /^(?:timeout exceeded when trying to connect|Connection terminated(?: unexpectedly| due to connection timeout)?|Cannot use a pool after calling end on the pool)(?:\.|$)/i.test(item.message)) return true;
    current = item.cause;
  }
  return false;
}

/**
 * Отвечает 503 с конечной задержкой повторения, сохраняя ошибку вместо пустого успешного результата.
 * @param error - Ошибка операции с БД.
 * @param response - Ещё не начатый HTTP-ответ.
 * @returns true, если временная ошибка уже обработана.
 */
export function sendTemporaryDatabaseError(error: unknown, response: Response): boolean {
  if (!isTemporaryDatabaseError(error) || response.headersSent) return false;
  response.set('Cache-Control', 'no-store');
  response.set('Retry-After', '5');
  response.status(503).json({ message: 'Сервис временно недоступен. Повторите запрос позже.' });
  return true;
}
