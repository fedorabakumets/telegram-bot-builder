/** @fileoverview Преобразование схемы входных данных в поля формы без разворачивания вложенных моделей. */
import { isObject, referenceTarget, type Fields } from './parser-tree';
import { MAX_DEPTH, MAX_SPEC_BYTES, type OperationBodyField, type OperationRequestBody } from './types';
import { sensitiveName } from './operation-credentials';
import { bodyShape, conditionalRequirements } from './operation-conditions';
import { privateFields, privacyBudget } from './schema-privacy';
import { scalarOperationExample } from './operation-example';
import { privateEnumName } from './enum-privacy';

/** Стандартные типы JSON, доступные в форме HTTP-запроса. */
const schemaTypes = new Set(['string', 'integer', 'number', 'boolean', 'object', 'array', 'null']);

/**
 * Ограничивает дублирование необязательных описаний при многократных ссылках на одно поле.
 * @returns Функция для выдачи пояснений в пределах размера входной спецификации.
 */
export function descriptionBudget() {
  const lengths = new Map<string, number>();
  const encoder = new TextEncoder();
  let remaining = MAX_SPEC_BYTES;
  return (value: unknown): string | undefined => {
    if (typeof value !== 'string' || !value || value.length > remaining) return undefined;
    let bytes = lengths.get(value);
    if (bytes === undefined) {
      bytes = encoder.encode(value).byteLength;
      lengths.set(value, bytes);
    }
    if (bytes > remaining) return undefined;
    remaining -= bytes;
    return value;
  };
}

/**
 * Находит непосредственную схему свойства, следуя только локальным ссылкам.
 * @param root - Очищенный документ коллекции.
 * @param value - Схема параметра, свойства или ссылка на неё.
 * @returns Цепочка от собственных настроек поля к общей модели.
 */
function schemaChain(root: Fields, value: unknown): Fields[] {
  const chain = new Set<Fields>();
  while (isObject(value) && !chain.has(value) && chain.size < MAX_DEPTH) {
    chain.add(value);
    if (typeof value.$ref !== 'string') break;
    value = referenceTarget(root, value.$ref, '');
  }
  return [...chain];
}

/**
 * Подбирает представление JSON, в том числе для сложных типов Telegram, передаваемых как строка.
 * @param schema - Схема значения из документа.
 * @returns Тип редактора или неопределённое значение при отсутствии описания.
 */
function inputType(schema: Fields): string | undefined {
  const telegram = schema['x-telegram-type'];
  if (typeof telegram === 'string') {
    if (telegram.startsWith('Array of ')) return 'array';
    if (!['String', 'Integer', 'Float', 'Boolean', 'Integer or String'].includes(telegram)) return 'object';
  }
  const types = Array.isArray(schema.type) ? schema.type.filter(type => type !== 'null') : [schema.type];
  if (types.length === 1 && typeof types[0] === 'string' && schemaTypes.has(types[0])) return types[0];
  if (isObject(schema.properties)) return 'object';
  if (schema.items !== undefined || Array.isArray(schema.prefixItems)) return 'array';
  return undefined;
}

/**
 * Выбирает ближайшую короткую подпись, сохраняя Unicode и единственную строку для карточки.
 * @param chain - Схема параметра и связанные локальные определения.
 * @returns Подпись длиной до 80 символов либо undefined при отсутствии заголовка.
 */
function fieldTitle(chain: Fields[]): string | undefined {
  for (const {title} of chain) {
    if (typeof title !== 'string') continue;
    const sample = title.slice(0, 256).replace(/\s+/gu, ' ').trim();
    if (!sample) continue;
    const chars = Array.from(sample);
    if (chars.length > 80 || title.length > 256) return chars.slice(0, 79).join('').trimEnd() + '…';
    return sample;
  }
  return undefined;
}

/**
 * Строит описание одного поля для формы и пропускает свойства тела с пометкой readOnly.
 * @param root - Очищенный документ.
 * @param name - Имя поля в запросе.
 * @param value - Схема поля.
 * @param required - Обязательность поля.
 * @param hintFor - Функция выдачи пояснения в пределах бюджета операции.
 * @param parameter - Объявление HTTP-параметра, если поле не является свойством тела.
 * @returns Описание для интерфейса либо undefined для поля ответа.
 */
export function operationField(root: Fields, name: string, value: unknown, required: boolean, hintFor: ReturnType<typeof descriptionBudget>, parameter?: Fields): OperationBodyField | undefined {
  const chain = schemaChain(root, value);
  if (!parameter && chain.some(schema => schema.readOnly === true)) return undefined;
  const type = chain.map(inputType).find(Boolean) ?? 'json';
  const hint = hintFor(parameter?.description ?? chain.find(schema => typeof schema.description === 'string')?.description);
  const field: OperationBodyField = { name, required, type };
  const title = fieldTitle(chain);
  if (title) field.title = title;
  if (hint) field.description = hint;
  if (sensitiveName.test(name) || chain.some(schema => schema.writeOnly === true || schema.format === 'password')) {
    field.sensitive = true;
  }
  /** Для ручной проверки используем только примеры публичных полей. */
  if (!field.sensitive && !privateEnumName(name)) {
    const example = [parameter, ...chain].map(scalarOperationExample).find(item => item !== undefined);
    if (example !== undefined) field.example = example;
  }
  return field;
}

/**
 * Собирает описание тела, его поля и применимые условия по ссылкам и allOf.
 * @param root - Очищенный документ.
 * @param schema - Схема тела выбранного формата.
 * @param hintFor - Общий бюджет текстов описания для шаблона.
 * @param description - Пояснение из объявления requestBody.
 * @returns Описание для формы с обычными и условно обязательными полями.
 */
export function bodyGuide(root: Fields, schema: unknown, hintFor: ReturnType<typeof descriptionBudget>, description: unknown) {
  const shape = bodyShape(root, schema);
  const hidden = privateFields(root, schema, privacyBudget());
  const rules = conditionalRequirements(root, shape);
  for (const name of shape.required) {
    if (!shape.properties.has(name)) shape.properties.set(name, undefined);
  }
  const fields = new Map<string, OperationBodyField>();
  for (const [name, value] of shape.properties) {
    const field = operationField(root, name, value, shape.required.has(name), hintFor);
    if (field) {
      if (hidden === null || hidden.has(name)) {
        field.sensitive = true;
        delete field.example;
      }
      fields.set(name, field);
    }
  }
  const guide: Pick<OperationRequestBody, 'description' | 'fields' | 'requiredRules'> = { fields: [...fields.values()] };
  const hint = hintFor(description ?? schemaChain(root, schema).find(part => typeof part.description === 'string')?.description);
  if (hint) guide.description = hint;
  for (const rule of rules) {
    const source = fields.get(rule.field);
    if (!source || source.sensitive) continue;
    const thenRequired = rule.thenRequired.filter(name => fields.has(name));
    const elseRequired = rule.elseRequired.filter(name => fields.has(name));
    if (thenRequired.length || elseRequired.length) (guide.requiredRules ??= []).push({ ...rule, thenRequired, elseRequired });
  }
  return guide;
}
