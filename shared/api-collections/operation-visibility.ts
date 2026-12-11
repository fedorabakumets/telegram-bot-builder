/** @fileoverview Переносимый выбор начальных полей для одной операции сохранённой API-коллекции. */
import { checkTree, childPointer, dereference, isObject, owns, referenceTarget, type Fields } from './parser-tree';
import { readOperationParameters } from './parser-operations';
import { normalizeVisibleFields, VISIBLE_FIELDS_EXTENSION } from './operation-fields';
import { CollectionImportError, HTTP_REQUEST_METHODS, MAX_DEPTH, MAX_SPEC_BYTES } from './types';

/**
 * Восстанавливает в очищенной копии только проверенные расширения исходящих операций.
 * @param root - Исходный документ.
 * @param copies - Узлы с расширением и их очищенные копии.
 */
export function restoreOperationVisibility(root: Fields, copies: Map<Fields, Fields[]>): void {
  if (!copies.size || !isObject(root.paths)) return;
  const checked = new Set<Fields>();
  for (const [path, raw] of Object.entries(root.paths)) {
    if (!path.startsWith('/')) continue;
    const pointer = childPointer('/paths', path);
    const item = dereference(root, raw, pointer);
    if (checked.has(item)) continue;
    checked.add(item);
    for (const verb of HTTP_REQUEST_METHODS) {
      const method = verb.toLowerCase();
      const op = item[method];
      if (!isObject(op)) continue;
      const targets = copies.get(op);
      if (!targets) continue;
      const fields = readOperationParameters(root, path, method);
      const selected = normalizeVisibleFields(op[VISIBLE_FIELDS_EXTENSION], fields, pointer + '/' + method + '/' + VISIBLE_FIELDS_EXTENSION);
      if (selected.length) for (const copy of targets) copy[VISIBLE_FIELDS_EXTENSION] = selected;
    }
  }
}

/**
 * Проверяет, проходит ли цепочка ссылок другого пути через выбранную запись paths.
 * @param root - Исходный документ.
 * @param raw - Описание другого пути.
 * @param target - Запись изменяемого пути до редактирования.
 * @returns Нужно ли сохранить прежнюю версию для этой ссылки.
 */
function referencesPath(root: Fields, raw: unknown, target: unknown): boolean {
  let value = raw;
  for (let depth = 0; depth < MAX_DEPTH && isObject(value) && typeof value.$ref === 'string'; depth++) {
    value = referenceTarget(root, value.$ref, '/paths');
    if (value === target) return true;
  }
  return false;
}

/**
 * Заменяет выбор для одной пары метод–путь без изменений входного документа и соседних операций.
 * @param document - Проверенный документ коллекции.
 * @param path - Точный путь из раздела paths.
 * @param method - HTTP-метод.
 * @param visibleFields - Новый список имён и расположений без значений.
 * @returns Новый документ либо null, если операция отсутствует.
 */
export function updateOperationVisibleFields(document: Fields, path: string, method: string, visibleFields: unknown): Fields | null {
  if (!HTTP_REQUEST_METHODS.some(verb => verb === method.toUpperCase()) || !path.startsWith('/') ||
      !isObject(document.paths) || !owns(document.paths, path)) return null;
  const raw = document.paths[path];
  const item = dereference(document, raw, childPointer('/paths', path));
  const key = method.toLowerCase();
  const op = item[key];
  if (!owns(item, key) || !isObject(op)) return null;
  const selected = normalizeVisibleFields(visibleFields, readOperationParameters(document, path, key));
  if (JSON.stringify(op[VISIBLE_FIELDS_EXTENSION] ?? []) === JSON.stringify(selected)) return document;
  const modified = { ...op };
  if (selected.length) modified[VISIBLE_FIELDS_EXTENSION] = selected;
  else delete modified[VISIBLE_FIELDS_EXTENSION];
  const paths: Fields = { ...document.paths, [path]: { ...item, [key]: modified } };
  // Если другие пути ссылаются именно на изменяемый путь, одной общей копии достаточно для всех.
  let previousPathRef: string | undefined;
  for (const [otherPath, other] of Object.entries(document.paths)) {
    if (otherPath === path || !otherPath.startsWith('/') || !referencesPath(document, other, raw)) continue;
    if (previousPathRef) paths[otherPath] = { $ref: previousPathRef };
    else {
      paths[otherPath] = raw;
      previousPathRef = '#/paths/' + encodeURIComponent(childPointer('', otherPath).slice(1));
    }
  }
  const updated = { ...document, paths };
  if (new TextEncoder().encode(JSON.stringify(updated)).byteLength > MAX_SPEC_BYTES) {
    throw new CollectionImportError(413, 'SPEC_TOO_LARGE', 'Описание OpenAPI с настройками операции превышает 2 МиБ.');
  }
  checkTree(updated);
  return updated;
}
