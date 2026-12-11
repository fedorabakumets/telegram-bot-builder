/** @fileoverview Выбор основного описания содержимого запроса или ответа OpenAPI. */
import { isObject, type Fields } from './parser-tree';

/**
 * Находит формат со структурированными данными, сохраняя исходное написание MIME-типа.
 * @param names - Ключи словаря content.
 * @returns Предпочтительный формат либо undefined, если словарь пуст.
 */
export function preferredMedia(names: Iterable<string>): string | undefined {
  let first: string | undefined;
  let json: string | undefined;
  let form: string | undefined;
  for (const name of names) {
    first ??= name;
    const essence = name.split(';', 1)[0].trim().toLowerCase();
    if (essence === 'application/json') return name;
    if (essence.endsWith('+json')) json ??= name;
    if (essence === 'application/x-www-form-urlencoded') form ??= name;
  }
  return json ?? form ?? first;
}

/**
 * Берёт схему выбранного типа содержимого.
 * @param content - Словарь форматов из OpenAPI.
 * @param mediaType - Выбранный тип.
 * @returns Описание структуры данных.
 */
export function mediaSchema(content: Fields, mediaType: string | undefined): unknown {
  const media = mediaType ? content[mediaType] : undefined;
  return isObject(media) ? media.schema : undefined;
}
