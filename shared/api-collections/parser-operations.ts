/** @fileoverview Индекс исходящих операций и чтение параметров с учётом переопределений. */
import { MAX_OPERATIONS, MAX_SPEC_BYTES, type CollectionOperation } from './types';
import { childPointer, dereference, invalid, objectAt, owns, type Fields } from './parser-tree';
import { inputWarnings } from './parser-input-warnings';
import { parameterKey } from './operation-fields';
import { operationTags } from './operation-tags';

/** Допустимые операции элемента пути в OpenAPI 3.0 и 3.1. */
const methods = ['get', 'put', 'post', 'delete', 'options', 'head', 'patch', 'trace'] as const;

/** Проверяет массив параметров и возвращает описания по паре расположение и имя. */
function parameterMap(root: Fields, list: unknown, pointer: string): Map<string, Fields> {
  const result = new Map<string, Fields>();
  if (list === undefined) return result;
  if (!Array.isArray(list)) invalid('Ожидается список параметров.', pointer);
  for (const [index, raw] of list.entries()) {
    const at = pointer + '/' + index;
    const param = dereference(root, raw, at, true);
    if (typeof param.name !== 'string' || !param.name.trim() ||
        !['query', 'header', 'cookie', 'path'].some(location => location === param.in)) {
      invalid('У параметра должны быть имя и допустимое расположение.', at);
    }
    const key = parameterKey(String(param.in), param.name);
    if (result.has(key)) invalid('Параметр повторяется в одном списке.', at);
    result.set(key, param);
  }
  return result;
}

/** Возвращает параметры одной операции: при совпадении имени и расположения приоритет у операции. */
export function readOperationParameters(document: Fields, path: string, method: string): Fields[] {
  const paths = objectAt(document.paths, '/paths');
  const at = childPointer('/paths', path);
  const item = dereference(document, paths[path], at);
  const op = objectAt(item[method.toLowerCase()], at + '/' + method.toLowerCase());
  const combined = parameterMap(document, item.parameters, at + '/parameters');
  const overrides = parameterMap(document, op.parameters, at + '/' + method.toLowerCase() + '/parameters');
  for (const [name, param] of overrides) combined.set(name, param);
  return [...combined.values()];
}

/** Собирает краткие карточки: структуры параметров и тела остаются в одном экземпляре документа. */
export function indexOperations(document: Fields, warnings: Set<string>): CollectionOperation[] {
  const operations: CollectionOperation[] = [];
  const paths = objectAt(document.paths, '/paths');
  const checked = new WeakSet<Fields>();
  const inputs = inputWarnings(document, warnings);
  const encoder = new TextEncoder();
  let indexSize = 0;
  /** Проверяет каждый набор параметров один раз даже при повторном использовании элемента пути. */
  function inspect(holder: Fields, pointer: string): void {
    if (checked.has(holder)) return;
    checked.add(holder);
    const parameters = parameterMap(document, holder.parameters, pointer + '/parameters');
    for (const param of parameters.values()) {
      if (param.content !== undefined) inputs.content(param.content);
      else inputs.schema(param.schema);
    }
    if (holder.requestBody !== undefined) inputs.content(dereference(document, holder.requestBody, pointer + '/requestBody').content);
  }
  for (const [path, raw] of Object.entries(paths)) {
    if (path.startsWith('x-')) continue;
    const at = childPointer('/paths', path);
    const item = dereference(document, raw, at);
    inspect(item, at);
    for (const method of methods) {
      if (!owns(item, method)) continue;
      const operation = objectAt(item[method], at + '/' + method);
      inspect(operation, at + '/' + method);
      if (operations.length >= MAX_OPERATIONS) invalid('Превышено допустимое число операций.', '/paths');
      /** Индекс хранит категории для построения групп в палитре. */
      const tags = operationTags(operation.tags);
      const entry: CollectionOperation = { method: method.toUpperCase(), path, ...(tags.length && { tags }) };
      for (const key of ['summary', 'operationId'] as const) {
        const label = operation[key];
        if (typeof label === 'string' && label.trim()) entry[key] = label.trim();
      }
      if (!operation.responses) warnings.add('Для части операций отсутствует описание ответа.');
      // Общий элемент пути может размножить большой заголовок; ограничиваем только производный индекс.
      indexSize += encoder.encode(JSON.stringify(entry)).byteLength;
      if (indexSize > MAX_SPEC_BYTES * methods.length) invalid('Индекс операций после разрешения ссылок слишком велик.', '/paths');
      operations.push(entry);
    }
  }
  if (!operations.length) invalid('В разделе paths нет исходящих HTTP-операций.', '/paths');
  return operations;
}
