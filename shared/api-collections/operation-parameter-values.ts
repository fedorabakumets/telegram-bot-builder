/** @fileoverview Безопасные типы и явные перечисления для редактора query-параметров и HTTP-заголовков. */
import { privateEnumName, privateEnumString } from './enum-privacy';
import { isObject, owns, referenceTarget, type Fields } from './parser-tree';
import { privateLocations } from './schema-privacy';
import { MAX_DEPTH, MAX_ENUM_OPTIONS, MAX_SPEC_BYTES, MAX_TREE_ITEMS, type OperationEnumValue, type OperationParameter } from './types';

/** Дополнительные проверки, способные ограничить множество скаляров помимо enum и типа. */
const scalarChecks = ['oneOf', 'anyOf', 'not', 'if', 'pattern', 'minLength', 'maxLength', 'multipleOf',
  'minimum', 'maximum', 'exclusiveMinimum', 'exclusiveMaximum'];
const jsonTypes = ['integer', 'number', 'string', 'boolean', 'object', 'array', 'null'];

/** Собирает локальные ссылки и простые allOf без раскрытия произвольно больших схем. */
function partsOf(root: Fields, schema: unknown, modern: boolean): Fields[] | undefined {
  const pending = [schema];
  const parts = new Set<Fields>();
  const seen = new Set<Fields>();
  while (pending.length) {
    const part = pending.pop();
    if (!isObject(part)) return undefined;
    if (seen.has(part)) continue;
    if (seen.size >= MAX_DEPTH) return undefined;
    seen.add(part);
    if (typeof part.$ref === 'string') {
      pending.push(referenceTarget(root, part.$ref, ''));
      if (!modern) continue;
    }
    parts.add(part);
    if (Array.isArray(part.allOf)) {
      if (part.allOf.length > MAX_DEPTH - pending.length) return undefined;
      for (const branch of part.allOf) pending.push(branch);
    }
  }
  return [...parts];
}

/** Читает заданные типы JSON с учётом пересечения allOf и nullable в OpenAPI 3.0. */
function declaredTypes(parts: Fields[], modern: boolean): string[] | undefined {
  let allowed: string[] | undefined;
  for (const part of parts) {
    if (part.type === undefined) continue;
    const types = Array.isArray(part.type) ? part.type : [part.type];
    if (types.length > jsonTypes.length || types.some(type => !jsonTypes.includes(type))) return [];
    const accepts = (type: string) => types.includes(type) || (type === 'integer' && types.includes('number')) ||
      (!modern && type === 'null' && part.nullable === true);
    allowed = (allowed ?? jsonTypes).filter(accepts);
  }
  if (allowed?.includes('number')) return allowed.filter(type => type !== 'integer');
  return allowed;
}

/** Проверяет скаляр, который может быть передан без изменения в обычном редакторе HTTP. */
function publicChoice(value: unknown): value is OperationEnumValue {
  if (value === null || typeof value === 'boolean') return true;
  if (typeof value === 'number') return Number.isFinite(value) && (!Number.isInteger(value) || Number.isSafeInteger(value));
  return typeof value === 'string' && !/[\u0000-\u001f\u007f-\u009f]/u.test(value) && !privateEnumString(value);
}

/** Восстанавливает все допустимые значения или отказывается от выдачи ограниченного списка целиком. */
function choices(parts: Fields[], allowed: string[] | undefined, modern: boolean, hidden: (part: Fields) => boolean,
  spend: (items: number) => boolean): OperationEnumValue[] | undefined {
  let result: OperationEnumValue[] | undefined;
  for (const part of parts) {
    if (scalarChecks.some(key => owns(part, key)) || hidden(part)) return;
    const constraints: unknown[] = [];
    if (owns(part, 'enum')) constraints.push(part.enum);
    if (modern && owns(part, 'const')) constraints.push([part.const]);
    for (const list of constraints) {
      if (!Array.isArray(list) || !list.length || list.length > MAX_ENUM_OPTIONS || !spend(list.length) || !list.every(publicChoice)) return;
      const unique = new Set<OperationEnumValue>(list);
      if (unique.size !== list.length) return;
      result = result ? result.filter(value => unique.has(value)) : [...unique];
    }
  }
  if (!result?.length) return;
  if (result.some(value => {
    const type = value === null ? 'null' : typeof value;
    return allowed && !allowed.includes(type) && !(Number.isInteger(value) && allowed.includes('integer'));
  })) return;
  // Query и заголовки передают текст; различающиеся только типом варианты будут неразличимы на проводе.
  return new Set(result.map(String)).size === result.length ? result : undefined;
}

/**
 * Настраивает вид редактора и добавляет ограниченный список публичных значений одной операции.
 * @param root - Текущий или ранее сохранённый OpenAPI-документ.
 * @returns Функция для заполнения параметра после проверки прав и признаков секретности.
 */
export function parameterValueGuide(root: Fields) {
  const modern = typeof root.openapi === 'string' && root.openapi.startsWith('3.1.');
  let hidden: ReturnType<typeof privateLocations> | undefined;
  let remaining = MAX_SPEC_BYTES;
  let work = MAX_TREE_ITEMS * 8;
  const spend = (items: number) => (work -= items) >= 0;
  return (parameter: OperationParameter, schema: unknown, jsonContent: boolean): void => {
    if (parameter.in !== 'query' && parameter.in !== 'header') return;
    const parts = partsOf(root, schema, modern);
    const allowed = parts && declaredTypes(parts, modern);
    const nonNull = allowed?.filter(type => type !== 'null');
    const converted = parts?.some(part => typeof part['x-telegram-type'] === 'string') &&
      (parameter.type === 'array' || parameter.type === 'object');
    if (nonNull?.length === 1) {
      const type = converted ? parameter.type : nonNull[0];
      parameter.type = type + (allowed!.includes('null') ? ' | null' : '');
    } else if (allowed?.length === 1 && allowed[0] === 'null') parameter.type = 'null';
    else if (allowed || parameter.type === 'json' || !parts || parts.some(part => part.oneOf || part.anyOf || part.not)) {
      parameter.type = jsonContent ? 'json' : 'unknown';
    }
    if (!parts || parameter.sensitive || privateEnumName(parameter.name) || remaining <= 0 || work <= 0 ||
        !parts.some(part => owns(part, 'enum') || (modern && owns(part, 'const')))) return;
    hidden ??= privateLocations(root);
    const values = choices(parts, allowed, modern, hidden, spend);
    if (!values) return;
    const size = new TextEncoder().encode(JSON.stringify(values)).byteLength;
    remaining -= size;
    if (remaining < 0) return;
    parameter.enumValues = values;
  };
}
