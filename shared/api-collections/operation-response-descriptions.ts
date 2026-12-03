/** @fileoverview Справка к объявленным ответам операции из локального OpenAPI для HTTP-ноды. */
import { isObject, owns, resolveLocalObject, type Fields } from './parser-tree';
import { CollectionImportError, MAX_RESPONSE_DESCRIPTION_CHARS } from './types';

/**
 * Читает ограниченный префикс исходного описания и сворачивает пробелы для однострочной подсказки.
 * @param value - Авторский текст из объекта ответа либо его локальной ссылки.
 * @returns Краткое описание до 256 символов с учётом многоточия либо отсутствие текста.
 */
export function shortResponseDescription(value: unknown): string | undefined {
  if (typeof value !== 'string') return undefined;
  const scanLimit = MAX_RESPONSE_DESCRIPTION_CHARS * 2;
  const prefix = value.slice(0, scanLimit).replace(/[\uD800-\uDBFF]$/u, '').replace(/\s+/gu, ' ').trim();
  if (!prefix) return undefined;
  const chars = Array.from(prefix);
  return value.length > scanLimit || chars.length > MAX_RESPONSE_DESCRIPTION_CHARS
    ? chars.slice(0, MAX_RESPONSE_DESCRIPTION_CHARS - 1).join('').trimEnd() + '…' : prefix;
}

/**
 * Читает только описания ответов выбранной операции, не разворачивая содержимое и его схемы.
 * @param root - Локальный документ коллекции.
 * @param responses - Словарь ответов операции.
 * @param statuses - Объявленные точные коды и диапазоны в порядке сопоставления.
 * @returns Словарь непустых пояснений или undefined при их отсутствии.
 */
export function operationResponseDescriptions(root: Fields, responses: unknown, statuses: readonly string[]): Record<string, string> | undefined {
  if (!isObject(responses)) return undefined;
  const descriptions: Record<string, string> = {};
  for (const status of [...statuses, 'default']) {
    if (!owns(responses, status) || !isObject(responses[status])) continue;
    try {
      const { item, description } = resolveLocalObject(root, responses[status], '/responses/' + status, true);
      const short = shortResponseDescription(description ?? item.description);
      if (short) descriptions[status] = short;
    } catch (error) {
      if (!(error instanceof CollectionImportError)) throw error;
    }
  }
  return Object.keys(descriptions).length ? descriptions : undefined;
}
