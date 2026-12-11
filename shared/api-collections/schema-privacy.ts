/** @fileoverview Защита значений полей, чья чувствительность объявлена в ссылке или другой ветви схемы. */
import { isObject, referenceTarget, type Fields } from './parser-tree';
import { credentialParameters, sensitiveName } from './operation-credentials';
import { privateEnumName } from './enum-privacy';
import { MAX_TREE_ITEMS } from './types';

/** Части схемы, которые проверяют то же значение JSON. Вложенное свойство начинает отдельную область. */
const alternatives = ['allOf', 'oneOf', 'anyOf'];
const branches = ['if', 'then', 'else', 'not'];

/**
 * Ограничивает повторные обходы общих ссылок. При исчерпании бюджета данные скрываются консервативно.
 * @returns Счётчик для одного документа или чтения операции.
 */
export function privacyBudget() {
  let remaining = MAX_TREE_ITEMS * 8;
  return (count: number) => (remaining -= count) >= 0;
}

/**
 * Посещает описания одного и того же значения через локальные ссылки и варианты.
 * @param root - Документ OpenAPI.
 * @param starts - Начальные определения значения.
 * @param spend - Общий предел обхода.
 * @param visit - Обработка одной части схемы.
 * @returns Удалось ли полностью исследовать область.
 */
function visitFamily(root: Fields, starts: unknown[], spend: (count: number) => boolean, visit: (part: Fields) => void): boolean {
  const pending = starts.slice();
  const seen = new Set<Fields>();
  while (pending.length) {
    if (!spend(1)) return false;
    const part = pending.pop();
    if (!isObject(part) || seen.has(part)) continue;
    seen.add(part);
    visit(part);
    if (typeof part.$ref === 'string') pending.push(referenceTarget(root, part.$ref, ''));
    for (const key of branches) if (isObject(part[key])) pending.push(part[key]);
    for (const key of alternatives) {
      const options = part[key];
      if (Array.isArray(options)) for (const option of options) pending.push(option);
    }
    if (isObject(part.dependentSchemas)) for (const entry of Object.values(part.dependentSchemas)) pending.push(entry);
  }
  return true;
}

/**
 * Выявляет пароль или writeOnly также внутри альтернатив и локальных ссылок.
 * @param root - Документ OpenAPI.
 * @param value - Проверяемое описание значения.
 * @param spend - Предел повторных ссылок.
 * @returns Нужно ли скрывать значение.
 */
export function privateSchema(root: Fields, value: unknown, spend: (count: number) => boolean): boolean {
  let secret = false;
  const complete = visitFamily(root, [value], spend, part => { if (part.writeOnly === true || part.format === 'password') secret = true; });
  return secret || !complete;
}

/**
 * Сопоставляет определения одноимённого свойства внутри одной формы с предикатами и ветвями.
 * @param root - Документ OpenAPI.
 * @param schema - Схема формы.
 * @param spend - Предел повторного обхода.
 * @param redact - Физические узлы, из которых очищенный экспорт удалит значения.
 * @returns Имена секретных полей либо null для слишком сложной формы.
 */
export function privateFields(root: Fields, schema: unknown, spend: (count: number) => boolean, redact?: WeakSet<Fields>): Set<string> | null {
  const definitions = new Map<string, unknown[]>();
  const names = new Set<string>();
  const complete = visitFamily(root, [schema], spend, part => {
    if (!isObject(part.properties)) return;
    for (const [name, field] of Object.entries(part.properties)) {
      const group = definitions.get(name);
      if (group) group.push(field);
      else definitions.set(name, [field]);
    }
  });
  if (!complete) return null;
  for (const [name, group] of definitions) {
    let secret = sensitiveName.test(name) || (!!redact && privateEnumName(name));
    const parts: Fields[] = [];
    if (!visitFamily(root, group, spend, part => {
      if (part.writeOnly === true || part.format === 'password') secret = true;
      if (redact) parts.push(part);
    })) return null;
    if (secret) {
      names.add(name);
      for (const part of parts) redact?.add(part);
    }
  }
  return names;
}

/**
 * Перед копированием документа помечает места хранения секретных const и enum, включая цели локальных ссылок.
 * @param root - Валидированный исходный документ.
 * @param credentialNames - Названия ключей авторизации из компонентов документа.
 * @returns Проверка, требуется ли удаление значений из узла схемы.
 */
export function privateLocations(root: Fields, credentialNames = credentialParameters(root).names): (part: Fields) => boolean {
  const marked = new WeakSet<Fields>();
  const spend = privacyBudget();
  const pending: unknown[] = [root];
  while (pending.length) {
    const node = pending.pop();
    if (Array.isArray(node)) { for (const child of node) pending.push(child); continue; }
    if (!isObject(node)) continue;
    for (const child of Object.values(node)) if (child && typeof child === 'object') pending.push(child);
    if (typeof node.name === 'string' && typeof node.in === 'string' &&
        (privateEnumName(node.name) || credentialNames.has(node.name.toLowerCase()))) {
      const schemas = [node.schema];
      if (isObject(node.content)) {
        for (const media of Object.values(node.content)) if (isObject(media)) schemas.push(media.schema);
      }
      if (!visitFamily(root, schemas, spend, part => marked.add(part))) return () => true;
    }
    if (!isObject(node.properties) && !alternatives.some(key => Array.isArray(node[key])) && !branches.some(key => isObject(node[key])) &&
        !(typeof node.$ref === 'string' && (node.writeOnly === true || node.format === 'password'))) continue;
    if (privateFields(root, node, spend, marked) === null) return () => true;
    if (privateSchema(root, node, spend) && !visitFamily(root, [node], spend, part => marked.add(part))) return () => true;
  }
  return part => marked.has(part);
}
