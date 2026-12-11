/** @fileoverview Отбор небольших публичных примеров входных значений OpenAPI. */
import { privateEnumString } from './enum-privacy';
import { isObject } from './parser-tree';

/**
 * Возвращает безопасный скалярный пример из OpenAPI 3.0 или 3.1.
 * @param source - Объявление параметра или схема поля.
 * @returns Пример для тестовой формы.
 */
export function scalarOperationExample(source: unknown): string | number | boolean | null | undefined {
  if (!isObject(source)) return undefined;
  const examples = source.examples;
  const candidates = Array.isArray(examples) ? examples : isObject(examples)
    ? Object.values(examples).map(example => isObject(example) ? example.value : undefined) : [];
  return [source.example, ...candidates].find((value): value is string | number | boolean | null =>
    value === null || typeof value === 'boolean' || (typeof value === 'number' && Number.isFinite(value)) ||
    (typeof value === 'string' && value.length <= 120 && !privateEnumString(value) &&
      !/[@{}\r\n]|[\w-]{25,}/u.test(value)));
}
