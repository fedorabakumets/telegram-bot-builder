/** @fileoverview Краткое описание успешного ответа операции без образцов или вложенных значений. */
import { mediaSchema, preferredMedia } from './operation-media';
import { operationResponseStatuses } from './operation-response-statuses';
import { shortResponseDescription } from './operation-response-descriptions';
import { dereference, isObject, owns, referenceTarget, type Fields } from './parser-tree';
import { CollectionImportError, type OperationSuccessResponse } from './types';

/**
 * Собирает поля для подсказки с учётом всех определений свойства и предела работы на одну операцию.
 * @param root - Документ для разрешения ссылок.
 * @param schema - Схема тела ответа.
 * @returns До пяти разрешённых имён свойств.
 */
function responseFields(root: Fields, schema: unknown): string[] {
  const dictionaries = new Set<Fields>();
  const output: string[] = [];
  let remaining = 4096;
  /**
   * Обходит только схемы того же значения по локальным ссылкам и композиции.
   * @param start - Начальное описание значения.
   * @param groups - Разрешённые способы композиции.
   * @param visit - Проверка части схемы; false завершает обход.
   * @returns Успешна ли проверка всех частей в пределах бюджета.
   */
  function everyPart(start: unknown, groups: string[], visit: (part: Fields) => boolean): boolean {
    const stack = [start];
    const seen = new Set<Fields>();
    while (stack.length) {
      if (--remaining < 0) return false;
      const current = stack.pop();
      if (current === false) return false;
      if (!isObject(current) || seen.has(current)) continue;
      seen.add(current);
      if (!visit(current)) return false;
      for (const group of groups) {
        const branches = current[group];
        if (!Array.isArray(branches)) continue;
        if (branches.length > remaining - stack.length) return false;
        for (let i = branches.length - 1; i >= 0; i--) stack.push(branches[i]);
      }
      if (typeof current.$ref === 'string') stack.push(referenceTarget(root, current.$ref, ''));
    }
    return true;
  }
  const object = everyPart(schema, ['allOf'], part => {
    if (part.type !== undefined && part.type !== 'object' && !(Array.isArray(part.type) && part.type.length <= 7 && part.type.includes('object'))) return false;
    if (part.oneOf || part.anyOf || part.then || part.else || part.dependentSchemas) return false;
    if (isObject(part.properties)) dictionaries.add(part.properties);
    return true;
  });
  if (!object) return [];
  const considered = new Set<string>();
  for (const dict of dictionaries) {
    for (const name in dict) {
      if (--remaining < 0) return output;
      if (!owns(dict, name) || !name || name.length > 256 || /[\u0000-\u001f\u007f]/u.test(name) || considered.has(name)) continue;
      considered.add(name);
      let readable = true;
      for (const fields of dictionaries) {
        if (--remaining < 0) return output;
        if (owns(fields, name) && !everyPart(fields[name], ['allOf', 'oneOf', 'anyOf'], part =>
          part.writeOnly !== true && !part.then && !part.else && !part.dependentSchemas)) {
          readable = false;
          break;
        }
      }
      if (readable) output.push(name);
      if (output.length === 5) return output;
    }
  }
  return output;
}

/**
 * Перечисляет объявленные типы содержимого без передачи произвольно длинных строк в подсказку.
 * @param content - Словарь типов ответа.
 * @returns Имена типов для выбора формата.
 */
function* mediaNames(content: Fields): Generator<string> {
  let remaining = 256;
  for (const name in content) {
    if (--remaining < 0) return;
    if (owns(content, name) && isObject(content[name]) && name && name.length <= 256 && !/[\u0000-\u001f\u007f]/u.test(name)) yield name;
  }
}

/**
 * Находит один успешный ответ: сначала явные коды 200–299, затем диапазон 2XX.
 * @param root - Очищенный документ спецификации.
 * @param responses - Описания ответов выбранной операции.
 * @param method - HTTP-метод в верхнем регистре.
 * @param statuses - Объявленные статусы с приоритетом точных кодов над диапазонами.
 * @returns Краткая подсказка для сохранения результата или undefined при отсутствии успешного ответа.
 */
export function operationSuccessResponse(root: Fields, responses: unknown, method: string, statuses = operationResponseStatuses(responses)): OperationSuccessResponse | undefined {
  if (!isObject(responses)) return undefined;
  for (const status of statuses) {
    if (!status.startsWith('2')) continue;
    try {
      const response = dereference(root, responses[status], '/responses/' + status, true);
      const result: OperationSuccessResponse = { status };
      const description = shortResponseDescription(response.description);
      if (description) result.description = description;
      if (method === 'HEAD' || status === '204' || status === '205' || !isObject(response.content)) return result;
      const media = preferredMedia(mediaNames(response.content));
      if (media) {
        result.mediaType = media;
        const fields = responseFields(root, mediaSchema(response.content, media));
        if (fields.length) result.fields = fields;
      }
      return result;
    } catch (error) {
      if (!(error instanceof CollectionImportError)) throw error;
    }
  }
  return undefined;
}
