/** @fileoverview Категории операций из тегов OpenAPI. */
import { childPointer, dereference, isObject, type Fields } from './parser-tree';
import { CollectionImportError, type CollectionOperation } from './types';

/**
 * Нормализует короткие подписи категорий.
 * @param value - Теги операции.
 * @returns Имена в порядке объявления.
 */
export function operationTags(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return [...new Set(value.slice(0, 16).flatMap(tag => typeof tag === 'string' && tag.trim() && tag.length <= 100
    ? [tag.trim()] : []))];
}

/**
 * Восстанавливает категории ранее импортированной коллекции.
 * @param document - Очищенная спецификация.
 * @param operations - Сохранённый индекс.
 * @returns Операции с тегами, если они заданы.
 */
export function restoreOperationTags(document: Fields, operations: CollectionOperation[]) {
  const paths = document.paths;
  if (!isObject(paths)) return operations;
  return operations.map(operation => {
    if (operation.tags !== undefined) return operation;
    try {
      const item = dereference(document, paths[operation.path], childPointer('/paths', operation.path));
      const source = item[operation.method.toLowerCase()];
      const tags = isObject(source) ? operationTags(source.tags) : [];
      return tags.length ? { ...operation, tags } : operation;
    } catch (error) {
      if (!(error instanceof CollectionImportError)) throw error;
      return operation;
    }
  });
}
