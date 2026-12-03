/** @fileoverview Ограниченный индекс описаний полей JSON-ответа для дерева проверки. */
import { mediaSchema, preferredMedia } from './operation-media';
import { shortResponseDescription } from './operation-response-descriptions';
import { dereference, isObject, referenceTarget, type Fields } from './parser-tree';
import { CollectionImportError } from './types';

/**
 * Собирает описания по объявленному HTTP-коду и пути в JSON.
 * @param root - Документ для разрешения локальных ссылок.
 * @param responses - Ответы выбранной операции.
 * @param statuses - Объявленные точные коды и диапазоны.
 * @returns Словари по статусам, в путях null обозначает элемент массива.
 */
export function operationResponseFieldDescriptions(root: Fields, responses: unknown, statuses: readonly string[]) {
  if (!isObject(responses)) return undefined;
  const result: Record<string, Record<string, string>> = {};
  let remaining = 2048;
  let fieldsLeft = 128;
  const visiting = new Set<Fields>();

  /** Обходит один путь схемы и ограничивает циклы, глубину и общий объём метаданных. */
  function visit(schema: unknown, path: (string | null)[], output: Record<string, string>) {
    if (--remaining < 0 || !fieldsLeft || path.length > 12 || !isObject(schema) || visiting.has(schema)) return;
    visiting.add(schema);
    try {
      const description = shortResponseDescription(schema.description);
      if (path.length && description && output[JSON.stringify(path)] === undefined) {
        output[JSON.stringify(path)] = description;
        fieldsLeft--;
      }
      if (typeof schema.$ref === 'string') visit(referenceTarget(root, schema.$ref, ''), path, output);
      if (Array.isArray(schema.allOf)) for (const part of schema.allOf) {
        if (remaining <= 0 || !fieldsLeft) break;
        visit(part, path, output);
      }
      if (isObject(schema.properties)) for (const key of Object.keys(schema.properties)) {
        if (remaining <= 0 || !fieldsLeft) break;
        if (key.length <= 256) visit(schema.properties[key], [...path, key], output);
      }
      if (isObject(schema.items)) visit(schema.items, [...path, null], output);
    } finally { visiting.delete(schema); }
  }

  for (const status of [...statuses, 'default']) {
    if (remaining <= 0 || !fieldsLeft) break;
    if (!isObject(responses[status])) continue;
    try {
      const response = dereference(root, responses[status], '/responses/' + status, true);
      if (!isObject(response.content)) continue;
      const media = preferredMedia(Object.keys(response.content));
      if (!media || !/(?:\/|\+)json$/i.test(media.split(';', 1)[0].trim())) continue;
      const output: Record<string, string> = {};
      visit(mediaSchema(response.content, media), [], output);
      if (Object.keys(output).length) result[status] = output;
    } catch (error) {
      if (!(error instanceof CollectionImportError)) throw error;
    }
  }
  return Object.keys(result).length ? result : undefined;
}
