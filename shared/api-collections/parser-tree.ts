/** @fileoverview Ограниченный обход JSON, проверка типов и внутренних ссылок импортируемой схемы. */
import { CollectionImportError, MAX_DEPTH, MAX_TREE_ITEMS } from './types';

/** Объект из документа, ключи которого могут быть любыми строками JSON. */
export type Fields = Record<string, unknown>;

/** Проверяет наличие собственного поля даже у словаря с ключом hasOwnProperty. */
export function owns(object: object, key: string): boolean {
  return Object.prototype.hasOwnProperty.call(object, key);
}

/** Проверяет, что значение является объектом JSON, а не массивом. */
export function isObject(value: unknown): value is Fields {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/** Возвращает указатель на поле в исходном документе для сообщения о проблеме. */
export function childPointer(pointer: string, key: string): string {
  return pointer + '/' + key.replace(/~/g, '~0').replace(/\//g, '~1');
}

/** Останавливает импорт с указанием места в документе без публикации значения поля. */
export function invalid(message: string, pointer?: string): never {
  throw new CollectionImportError(422, 'INVALID_OPENAPI', message, pointer);
}

/** Извлекает объект JSON и сообщает место, где обнаружен другой тип. */
export function objectAt(value: unknown, pointer: string): Fields {
  if (!isObject(value)) invalid('Ожидается объект JSON.', pointer);
  return value;
}

/** Находит цель локальной ссылки с учётом экранирования RFC 6901 и собственных полей. */
function findTarget(root: unknown, ref: unknown, pointer: string): unknown {
  if (typeof ref !== 'string' || !ref.startsWith('#')) {
    invalid('Для импорта соберите описание и его ссылки в один файл OpenAPI.', pointer);
  }
  let fragment: string;
  try {
    fragment = decodeURIComponent(ref.slice(1));
  } catch {
    invalid('Некорректная кодировка локального JSON Pointer.', pointer);
  }
  if (!fragment) return root;
  if (!fragment.startsWith('/') || /~(?![01])/.test(fragment)) {
    invalid('Поддерживаются ссылки на локальный JSON Pointer.', pointer);
  }
  let target = root;
  for (const token of fragment.slice(1).split('/')) {
    const key = token.replace(/~1/g, '/').replace(/~0/g, '~');
    if (Array.isArray(target)) {
      if (!/^(0|[1-9]\d*)$/.test(key) || !owns(target, key)) invalid('Цель локальной ссылки не найдена.', pointer);
      target = target[Number(key)];
    } else {
      if (!isObject(target) || !owns(target, key)) invalid('Цель локальной ссылки не найдена.', pointer);
      target = target[key];
    }
  }
  return target;
}

/** Успешные ссылки одного документа; кеш исчезает вместе с документом. */
const references = new WeakMap<Fields, Map<string, unknown>>();

/** Повторно используемые ссылки разрешаются один раз независимо от количества операций. */
export function referenceTarget(root: Fields, ref: unknown, pointer: string): unknown {
  let entries = references.get(root);
  if (!entries) {
    entries = new Map();
    references.set(root, entries);
  }
  if (typeof ref === 'string' && entries.has(ref)) return entries.get(ref);
  const found = findTarget(root, ref, pointer);
  if (typeof ref === 'string') entries.set(ref, found);
  return found;
}

/** Проверяет глубину и объём до преобразования. Ссылка не приводит к повторному обходу цели. */
export function checkTree(root: Fields): void {
  let count = 0;
  // PostgreSQL хранит строки в UTF-8; JSON.parse также пропускает отдельные суррогаты и нулевой байт.
  const invalidUnicode = /[\u0000\uD800-\uDFFF]/u;
  /** Обходит физическое дерево, вычисляя текст указателя только для конкретной ошибки или ссылки. */
  function visit(value: unknown, path: string[], level: number): void {
    if (++count > MAX_TREE_ITEMS || level > MAX_DEPTH ||
        (Array.isArray(value) && value.length > MAX_TREE_ITEMS - count)) {
      invalid('Превышен лимит глубины или числа элементов JSON.');
    }
    if ((typeof value === 'string' && invalidUnicode.test(value)) ||
        (typeof value === 'number' && !Number.isFinite(value))) {
      invalid('JSON содержит непереносимую строку или число.', path.reduce(childPointer, ''));
    }
    if (value === null || typeof value !== 'object') return;
    for (const [key, child] of Object.entries(value)) {
      if (invalidUnicode.test(key)) invalid('Имя свойства содержит недопустимый символ.', path.reduce(childPointer, ''));
      path.push(key);
      if (key === '$ref' && typeof child === 'string') {
        referenceTarget(root, child, path.reduce(childPointer, ''));
      }
      visit(child, path, level + 1);
      path.pop();
    }
  }
  visit(root, [], 1);
}

/**
 * Читает цепочку локальных ссылок и сохраняет ближайшее пояснение Reference Object OpenAPI 3.1.
 * @param root - Исходный документ.
 * @param value - Объект либо ссылка на него.
 * @param pointer - Место входного значения для диагностики.
 * @param referenceDescription - Поддерживает ли ожидаемый объект пояснение из Reference Object.
 * @returns Исходный целевой объект и отдельное переопределение описания, если оно задано.
 */
export function resolveLocalObject(root: Fields, value: unknown, pointer: string, referenceDescription = false) {
  let item = objectAt(value, pointer);
  const seen = new Set<Fields>();
  const overrideAllowed = referenceDescription && typeof root.openapi === 'string' && root.openapi.startsWith('3.1.');
  let description: string | undefined;
  while (owns(item, '$ref')) {
    if (seen.has(item) || seen.size >= MAX_DEPTH) invalid('Циклическая или слишком длинная цепочка ссылок описания.', pointer);
    seen.add(item);
    if (overrideAllowed && description === undefined && typeof item.description === 'string') description = item.description;
    item = objectAt(referenceTarget(root, item.$ref, pointer), pointer);
  }
  return { item, description };
}

/**
 * Возвращает объект из документа с приоритетным описанием ближайшей ссылки OpenAPI 3.1.
 * @param root - Исходный документ.
 * @param value - Объект либо локальная ссылка.
 * @param pointer - Место входного значения для диагностики.
 * @param referenceDescription - Поддерживает ли тип объекта переопределение описания.
 * @returns Целевой объект с применённым описанием при наличии.
 */
export function dereference(root: Fields, value: unknown, pointer: string, referenceDescription = false): Fields {
  const { item, description } = resolveLocalObject(root, value, pointer, referenceDescription);
  return description === undefined ? item : { ...item, description };
}
