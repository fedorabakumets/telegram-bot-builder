/** @fileoverview Идентификаторы полей HTTP и проверка расширения начальной видимости OpenAPI. */
import { isObject, owns, type Fields } from './parser-tree';
import { CollectionImportError, MAX_VISIBLE_FIELDS, type OperationParameter, type VisibleOperationField } from './types';

/** Ключ расширения на объекте операции OpenAPI. */
export const VISIBLE_FIELDS_EXTENSION = 'x-botcraft-visible-fields';

/**
 * Учитывает точное имя query и регистронезависимое имя HTTP-заголовка.
 * @param location - Расположение параметра в HTTP.
 * @param name - Точное имя параметра.
 * @returns Устойчивый ключ пары.
 */
export function parameterKey(location: string, name: string): string {
  return location + ':' + (location === 'header' ? name.toLowerCase() : name);
}

/**
 * Проверяет возможность выбрать поле в конструкторе по имени без передачи его значения.
 * @param location - Расположение параметра.
 * @param name - Предложенное имя.
 * @returns Допустимо ли сохранить такой идентификатор.
 */
export function canSelectVisibleField(location: string, name: string): boolean {
  if (!name.trim() || name.length > 256 || /[{}\u0000-\u001f\u007f-\u009f]/u.test(name)) return false;
  if (location === 'query') return true;
  return location === 'header' && /^[!#$%&'*+.^_`|~0-9A-Za-z-]+$/.test(name);
}

/**
 * Проверяет расширение по параметрам конкретной операции, возвращая только канонические имена.
 * @param value - Входной список.
 * @param parameters - Параметры после наследования на уровне пути.
 * @param pointer - Место описания в исходном документе.
 * @returns Список выбранных необязательных полей без пользовательских значений.
 */
export function normalizeVisibleFields(value: unknown, parameters: ReadonlyArray<Fields | OperationParameter>, pointer?: string): VisibleOperationField[] {
  const reject = (message: string): never => { throw new CollectionImportError(422, 'INVALID_VISIBLE_FIELDS', message, pointer); };
  if (!Array.isArray(value) || value.length > MAX_VISIBLE_FIELDS) {
    return reject('Список начальных полей должен содержать не более 256 элементов.');
  }
  if (!value.length) return [];
  const available = new Map<string, VisibleOperationField>();
  for (const field of parameters) {
    if ((field.in === 'query' || field.in === 'header') && typeof field.name === 'string' && !field.required && canSelectVisibleField(field.in, field.name)) {
      available.set(parameterKey(field.in, field.name), { in: field.in, name: field.name });
    }
  }
  const selected: VisibleOperationField[] = [];
  for (const item of value) {
    if (!isObject(item) || !owns(item, 'in') || !owns(item, 'name') || Object.keys(item).length !== 2 ||
        (item.in !== 'query' && item.in !== 'header') || typeof item.name !== 'string' || !canSelectVisibleField(item.in, item.name)) {
      return reject('Для каждого поля передайте только расположение query или header и допустимое имя.');
    }
    const key = parameterKey(item.in, item.name);
    const field = available.get(key);
    if (!field) return reject('Выбирайте объявленные необязательные параметры операции без повторений.');
    selected.push(field);
    available.delete(key);
  }
  return selected;
}
