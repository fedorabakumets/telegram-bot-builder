/** @fileoverview Ошибки HTTP с проверенным статусом и рекомендацией сервера о времени повтора. */

/** Ошибка ответа API с метаданными, независимыми от текста сообщения. */
export class HttpResponseError extends Error {
  /** Фактический HTTP-статус ответа, не значение из JSON. */
  readonly status: number;
  /** Рекомендованная задержка до следующей попытки в миллисекундах. */
  readonly retryAfterMs: number | null;

  /**
   * Сохраняет совместимые поля ответа и защищает транспортные метаданные от подмены.
   * @param response - Неуспешный ответ API.
   * @param data - Разобранное тело ошибки либо отсутствие JSON.
   */
  constructor(response: Response, data?: Record<string, unknown>) {
    super(typeof data?.message === 'string' ? data.message : `${response.status}: ${response.statusText}`);
    Object.assign(this, data);
    this.name = 'HttpResponseError';
    this.status = response.status;
    this.retryAfterMs = parseRetryAfter(response.headers.get('Retry-After'));
  }
}

/**
 * Преобразует количество секунд или HTTP-дату в неотрицательную задержку.
 * @param value - Заголовок Retry-After.
 * @param now - Текущее время для воспроизводимой проверки даты.
 * @returns Задержка либо отсутствие корректной рекомендации.
 */
export function parseRetryAfter(value: string | null, now = Date.now()): number | null {
  if (!value?.trim()) return null;
  const raw = value.trim();
  if (/^\d+(?:\.\d+)?$/.test(raw)) {
    const milliseconds = Number(raw) * 1000;
    return Number.isFinite(milliseconds) ? milliseconds : null;
  }
  if (/^[+-]?\d/.test(raw)) return null;
  const date = Date.parse(raw);
  return Number.isFinite(date) ? Math.max(0, date - now) : null;
}

/**
 * Сохраняет поля бизнес-ошибки и статус даже при невалидном или не-JSON ответе прокси.
 * @param response - Ответ fetch.
 * @returns Завершение проверки либо исключение с метаданными HTTP.
 */
export async function throwIfResNotOk(response: Response): Promise<void> {
  if (response.ok) return;
  let data: unknown;
  try { data = await response.json(); } catch { /* Прокси может вернуть HTML или пустое тело. */ }
  throw new HttpResponseError(response, data && typeof data === 'object' && !Array.isArray(data)
    ? data as Record<string, unknown> : undefined);
}
