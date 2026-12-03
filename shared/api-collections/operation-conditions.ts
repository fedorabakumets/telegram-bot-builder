/** @fileoverview Представимые в форме условия JSON Schema для обязательных полей верхнего уровня. */
import { isObject, owns, referenceTarget, type Fields } from './parser-tree';
import { MAX_DEPTH, MAX_SPEC_BYTES, MAX_TREE_ITEMS, type OperationRequiredRule } from './types';
import { sensitiveName } from './operation-credentials';

/**
 * Находит безусловные части описания объекта через локальные ссылки и allOf.
 * @param root - Документ коллекции.
 * @param schema - Схема тела или одной ветви.
 * @param spend - Общий предел работы для повторяющихся по ссылкам ветвей.
 * @returns Свойства, обязательные имена и части схемы для последующего разбора условий.
 */
export function bodyShape(root: Fields, schema: unknown, spend?: (items: number) => boolean) {
  const parts = new Set<Fields>();
  const required = new Set<string>();
  const properties = new Map<string, unknown>();
  const pending = [schema];
  while (pending.length) {
    const part = pending.pop();
    if (spend && !spend(1)) break;
    if (!isObject(part) || parts.has(part)) continue;
    parts.add(part);
    if (isObject(part.properties)) {
      const names = Object.keys(part.properties);
      if (spend && !spend(names.length)) break;
      for (const name of names) {
        if (!properties.has(name)) properties.set(name, part.properties[name]);
      }
    }
    if (Array.isArray(part.required)) {
      if (spend && !spend(part.required.length)) break;
      for (const name of part.required) if (typeof name === 'string') required.add(name);
    }
    if (Array.isArray(part.allOf)) {
      if (spend && !spend(part.allOf.length)) break;
      for (let i = part.allOf.length - 1; i >= 0; i--) pending.push(part.allOf[i]);
    }
    if (typeof part.$ref === 'string') pending.push(referenceTarget(root, part.$ref, ''));
  }
  return { parts, required, properties };
}

/** Аннотации JSON Schema не участвуют в проверке дискриминатора. */
const annotations = new Set(['title', 'description', '$comment', 'examples', 'default', 'deprecated', 'readOnly']);

/** Диалекты, для которых известно поведение if/then/else и типизированного const. */
const conditionalDialects = new Set([
  'https://spec.openapis.org/oas/3.1/dialect/base', 'https://json-schema.org/draft/2020-12/schema',
  'https://json-schema.org/draft/2019-09/schema', 'http://json-schema.org/draft-07/schema',
]);

/** Определяет поддержку условных правил для явно объявленного диалекта схемы. */
function supportsConditions(dialect: unknown): boolean {
  return dialect === undefined || (typeof dialect === 'string' && conditionalDialects.has(dialect.replace(/#$/, '')));
}

/**
 * Читает простой предикат, не отбрасывая влияющие на него ограничения рядом со ссылкой.
 * @param root - Документ коллекции.
 * @param input - Проверяемая схема.
 * @param supported - Разрешённые ключевые слова.
 * @returns Схема либо undefined для неподдерживаемой комбинации.
 */
function simpleSchema(root: Fields, input: unknown, supported: string[]): Fields | undefined {
  let value = input;
  for (let depth = 0; depth < MAX_DEPTH && isObject(value); depth++) {
    const keys = Object.keys(value).filter(key => !annotations.has(key));
    if (!owns(value, '$ref')) return keys.every(key => supported.includes(key)) ? value : undefined;
    if (keys.length !== 1) return undefined;
    value = referenceTarget(root, value.$ref, '');
  }
  return undefined;
}

/**
 * Разбирает строго одно условие равенства, сохраняя значение null и поведение отсутствующего поля.
 * @param root - Документ коллекции.
 * @param input - Значение ключа if.
 * @returns Представимое условие или undefined.
 */
function discriminator(root: Fields, input: unknown): Pick<OperationRequiredRule, 'field' | 'equals' | 'matchesWhenMissing'> | undefined {
  const condition = simpleSchema(root, input, ['type', 'properties', 'required']);
  if (!condition || (condition.type !== undefined && condition.type !== 'object') || !isObject(condition.properties)) return;
  const entries = Object.entries(condition.properties);
  if (entries.length !== 1) return;
  const [field, raw] = entries[0];
  if (sensitiveName.test(field) || (condition.required !== undefined &&
      (!Array.isArray(condition.required) || !condition.required.every(name => name === field)))) return;
  const test = simpleSchema(root, raw, ['type', 'const', 'enum']);
  if (!test) return;
  const hasEnum = owns(test, 'enum');
  if (hasEnum && (!Array.isArray(test.enum) || test.enum.length !== 1)) return;
  const singleton = Array.isArray(test.enum) ? test.enum[0] : undefined;
  const equals = owns(test, 'const') ? test.const : singleton;
  if (equals !== null && typeof equals !== 'string' && typeof equals !== 'boolean' && typeof equals !== 'number') return;
  if (hasEnum && singleton !== equals) return;
  const jsonType = equals === null ? 'null' : typeof equals;
  if (test.type !== undefined && test.type !== jsonType && !(test.type === 'integer' && Number.isInteger(equals))) return;
  return { field, equals, matchesWhenMissing: !(Array.isArray(condition.required) && condition.required.length) };
}

/**
 * Извлекает условия OpenAPI 3.1 и дополняет набор потенциальных полей определениями из ветвей.
 * @param root - Документ коллекции.
 * @param shape - Безусловная форма объекта, включая части allOf и ссылки.
 * @returns Только представимые условия обязательности.
 */
export function conditionalRequirements(root: Fields, shape: ReturnType<typeof bodyShape>): OperationRequiredRule[] {
  if (typeof root.openapi !== 'string' || !root.openapi.startsWith('3.1.') || !supportsConditions(root.jsonSchemaDialect)) return [];
  for (const part of shape.parts) if (!supportsConditions(part.$schema)) return [];
  const rules: OperationRequiredRule[] = [];
  const branches = new Map<unknown, ReturnType<typeof bodyShape>>();
  let work = MAX_TREE_ITEMS;
  const spend = (items: number) => (work -= items) >= 0;
  let remainingNames = MAX_TREE_ITEMS;
  let remainingText = MAX_SPEC_BYTES;
  for (const part of shape.parts) {
    if (!owns(part, 'if') || (!owns(part, 'then') && !owns(part, 'else'))) continue;
    const predicate = discriminator(root, part.if);
    if (!predicate) continue;
    const sides = [part.then, part.else].map(branch => {
      let projected = branches.get(branch);
      if (!projected) {
        projected = bodyShape(root, branch, spend);
        branches.set(branch, projected);
      }
      return projected;
    });
    if (work < 0) break;
    const count = sides[0].required.size + sides[1].required.size;
    if (!count) continue;
    remainingNames -= count;
    if (remainingNames < 0) break;
    const thenRequired = [...sides[0].required];
    const elseRequired = [...sides[1].required];
    remainingText -= predicate.field.length + (typeof predicate.equals === 'string' ? predicate.equals.length : 0);
    for (const name of thenRequired) remainingText -= name.length;
    for (const name of elseRequired) remainingText -= name.length;
    if (remainingText < 0) break;
    rules.push({ ...predicate, thenRequired, elseRequired });
    for (const side of sides) {
      for (const name of side.required) {
        if (shape.properties.get(name) === undefined) shape.properties.set(name, side.properties.get(name));
      }
    }
    if (!shape.properties.has(predicate.field)) shape.properties.set(predicate.field, undefined);
  }
  return rules;
}
