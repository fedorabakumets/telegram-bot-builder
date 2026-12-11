/** @fileoverview Проверка условно обязательных свойств по текущему черновику JSON без подстановки переменных. */
import type { OperationBodyField, OperationRequiredRule } from '@shared/api-collections/types';
import { owns } from '@shared/api-collections/parser-tree';

/** Условная обязательность одного поля из описания API. */
interface FieldRequirement {
  /** Хотя бы одно условие уже требует поле. */
  required: boolean;
  /** Для выбора ветки требуется готовый JSON или значение переменной. */
  pending: boolean;
  /** Пояснения автора схемы в терминах исходных имён JSON. */
  reasons: Set<string>;
}

/**
 * Читает только готовый объект, сохраняя исходный текст с шаблонами в редакторе.
 * @param text - Содержимое редактора JSON.
 * @returns Поля объекта или null во время ввода, для шаблона целого тела или другого типа данных.
 */
function readBody(text: string): Record<string, unknown> | null {
  try {
    const body = JSON.parse(text);
    return body && typeof body === 'object' && !Array.isArray(body) ? body : null;
  } catch {
    return null;
  }
}

/** Распознаёт шаблонную подстановку, в том числе внутри обычного текста. */
const variable = /\{[^{}]+\}/u;

/**
 * Читает условие JSON Schema по наличию собственного поля и точному типизированному равенству.
 * @param body - Текущий объект или null во время ввода.
 * @param dynamicKeys - Могут ли имена полей измениться при подстановке переменных.
 * @param rule - Ветки условия спецификации.
 * @returns Выбор ветки или undefined, когда значение станет известно позднее.
 */
function matchRule(body: Record<string, unknown> | null, dynamicKeys: boolean, rule: OperationRequiredRule) {
  if (!body) return undefined;
  if (!owns(body, rule.field)) return dynamicKeys ? undefined : rule.matchesWhenMissing;
  const value = body[rule.field];
  if (typeof value === 'string' && variable.test(value)) return undefined;
  return value === rule.equals;
}

/**
 * Вычисляет обязательность по всем условиям, в том числе при совпадении их целей.
 * @param text - JSON-текст без изменений и подстановок.
 * @param fields - Известные имена и признаки чувствительных полей.
 * @param rules - Условия из выбранной операции.
 * @returns Правила для показа и функция проверки отсутствия конкретного поля.
 */
export function bodyFieldRequirements(text: string, fields: OperationBodyField[], rules: OperationRequiredRule[]) {
  const body = readBody(text);
  const dynamicKeys = body !== null && Object.keys(body).some(key => variable.test(key));
  const sensitive = new Set(fields.filter(field => field.sensitive).map(field => field.name));
  const requirements = new Map<string, FieldRequirement>();
  for (const rule of rules) {
    const match = matchRule(body, dynamicKeys, rule);
    const thenRequired = new Set(rule.thenRequired);
    const elseRequired = new Set(rule.elseRequired);
    for (const name of new Set([...thenRequired, ...elseRequired])) {
      const state = requirements.get(name) ?? { required: false, pending: false, reasons: new Set<string>() };
      const then = thenRequired.has(name);
      if (then && elseRequired.has(name)) {
        state.required = true;
      } else {
        state.required ||= match === then;
        state.pending ||= match === undefined;
        const missing = rule.matchesWhenMissing === then ? ' или поле отсутствует' : '';
        const comparison = then ? '=' : '≠';
        const reason = sensitive.has(rule.field) ? `Зависит от поля ${rule.field}.` :
          `Обязательно, если ${rule.field} ${comparison} ${JSON.stringify(rule.equals)}${missing}.`;
        state.reasons.add(reason);
      }
      requirements.set(name, state);
    }
  }
  return { requirements, missing: (name: string) => !!body && !dynamicKeys && !owns(body, name) };
}
