/** @fileoverview Ограниченное хранение последнего очищенного ответа HTTP-ноды в текущем браузере. */
import { httpRequestTestResultSchema, type HttpRequestTestResult } from '@shared/http-request-test';

/** Собственный префикс ключей позволяет удалять только ответы ручной проверки. */
export const HTTP_TEST_STORAGE_PREFIX = 'botcraft.http-test.v1:';
/** Сохраняем до двенадцати последних результатов для всех проектов этого браузера. */
export const HTTP_TEST_STORAGE_LIMIT = 12;
/** Предел одного сериализованного ответа с метаданными, в байтах UTF-8. */
export const HTTP_TEST_STORAGE_BYTES = 192 * 1024;
/** Событие этой вкладки дополняет межвкладочное событие storage. */
export const HTTP_TEST_STORAGE_EVENT = 'botcraft:http-test-results';

/**
 * Формирует отдельный ключ для авторизованного пользователя и ноды конкретного проекта.
 * @param owner - Идентификатор подтверждённой серверной сессии.
 * @param project - Идентификатор проекта.
 * @param node - Идентификатор ноды.
 * @returns Ключ либо null для неполного контекста.
 */
export function httpTestStorageKey(owner: number | null, project: number | undefined, node: string): string | null {
  if (!owner || !Number.isSafeInteger(owner) || owner < 1 || !project || !Number.isSafeInteger(project) || project < 1 || !node) return null;
  return HTTP_TEST_STORAGE_PREFIX + JSON.stringify([owner, project, node]);
}

/**
 * Читает стабильный снимок для React, включая случай блокировки localStorage браузером.
 * @param key - Ключ доступной ноды.
 * @returns Сериализованный ответ либо null.
 */
export function readHttpTestResult(key: string | null): string | null {
  try { return key ? window.localStorage.getItem(key) : null; } catch { return null; }
}

/**
 * Проверяет версию и формат результата из хранилища без доверия сохранённым данным.
 * @param text - Исходная строка из localStorage.
 * @returns Проверенный ответ либо null при повреждении.
 */
export function decodeHttpTestResult(text: string | null): HttpRequestTestResult | null {
  if (!text || text.length > HTTP_TEST_STORAGE_BYTES) return null;
  try { return httpRequestTestResultSchema.safeParse(JSON.parse(text)).data ?? null; } catch { return null; }
}

/**
 * Перечисляет только наши записи по возрастанию времени получения.
 * @param storage - Хранилище текущего origin.
 * @param keep - Обновляемая запись, которую нельзя вытеснить перед сохранением.
 * @returns Ключи кандидатов на вытеснение, от старых к новым.
 */
function oldestResults(storage: Storage, keep: string): string[] {
  const entries: { key: string; time: number }[] = [];
  for (let i = 0; i < storage.length; i++) {
    const key = storage.key(i);
    if (!key?.startsWith(HTTP_TEST_STORAGE_PREFIX) || key === keep) continue;
    const result = decodeHttpTestResult(storage.getItem(key));
    entries.push({ key, time: result ? Date.parse(result.capturedAt) : 0 });
  }
  return entries.sort((a, b) => a.time - b.time || a.key.localeCompare(b.key)).map(entry => entry.key);
}

/**
 * Записывает только поля DTO либо удаляет ответ; сбой хранения не прерывает тест запроса.
 * @param key - Изолированный ключ активной ноды.
 * @param result - Очищенный сервером ответ либо null для удаления.
 * @returns Успешна ли запись или очистка.
 */
export function writeHttpTestResult(key: string, result: HttpRequestTestResult | null): boolean {
  try {
    const storage = window.localStorage;
    if (!result) { storage.removeItem(key); return true; }
    const checked = httpRequestTestResultSchema.safeParse(result);
    if (!checked.success) return false;
    const text = JSON.stringify(checked.data);
    const previous = decodeHttpTestResult(storage.getItem(key));
    if (previous && Date.parse(previous.capturedAt) > Date.parse(result.capturedAt)) return false;
    if (new TextEncoder().encode(text).byteLength > HTTP_TEST_STORAGE_BYTES) {
      storage.removeItem(key);
      return false;
    }
    const evictable = oldestResults(storage, key);
    for (;;) {
      try { storage.setItem(key, text); break; }
      catch (error) {
        if (!(error instanceof DOMException) || error.name !== 'QuotaExceededError' || !evictable.length) return false;
        storage.removeItem(evictable.shift()!);
      }
    }
    for (const stale of oldestResults(storage, key).slice(0, 1 - HTTP_TEST_STORAGE_LIMIT)) storage.removeItem(stale);
    return true;
  } catch { return false; }
  finally { if (typeof window !== 'undefined') window.dispatchEvent(new Event(HTTP_TEST_STORAGE_EVENT)); }
}
