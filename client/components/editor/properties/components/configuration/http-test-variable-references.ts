/** @fileoverview Поиск ссылок, которые использует пробный HTTP-запрос. */
import type { Node } from '@shared/schema';

/**
 * Находит ссылки в том же синтаксисе, что и серверные подстановки.
 * @param value - Строка или сериализованное поле запроса.
 * @returns Имена переменных, включая составные пути.
 */
export function httpTestVariableReferences(value: unknown): string[] {
  if (typeof value !== 'string') return [];
  return [...value.matchAll(/\{([\p{L}\p{N}_]+(?:\.[\p{L}\p{N}_]+|\[-?\d+\])*)\}/gu)].map(match => match[1]);
}

/**
 * Выбирает только настройки авторизации, использованные запросом.
 * @param data - Настройки проверяемой ноды.
 * @returns Строки с возможными ссылками на переменные.
 */
export function httpTestAuthSources(data: Node['data']): (string | undefined)[] {
  switch (data.httpRequestAuthType) {
    case 'bearer': return [data.httpRequestAuthBearerToken];
    case 'basic': return data.httpRequestAuthBasicUsername ? [data.httpRequestAuthBasicUsername, data.httpRequestAuthBasicPassword] : [];
    case 'header': return data.httpRequestAuthHeaderName ? [data.httpRequestAuthHeaderName, data.httpRequestAuthHeaderValue] : [];
    case 'query': return data.httpRequestAuthQueryName ? [data.httpRequestAuthQueryName, data.httpRequestAuthQueryValue] : [];
    default: return [];
  }
}

/**
 * Читает тестовое значение по собственному ключу или вложенному пути без методов ES2022.
 * @param values - JSON тестовых переменных.
 * @param name - Имя ссылки из запроса.
 * @returns Значение, если путь существует.
 */
export function readHttpTestVariable(values: Record<string, unknown>, name: string): unknown {
  if (Object.prototype.hasOwnProperty.call(values, name)) return values[name];
  let value: unknown = values;
  for (const part of name.match(/[^.\[\]]+|\[-?\d+\]/g) ?? []) {
    if (typeof value === 'string') {
      try { value = JSON.parse(value); } catch { return undefined; }
    }
    let key = part;
    if (part.startsWith('[') && Array.isArray(value)) {
      const index = Number(part.slice(1, -1));
      key = String(index < 0 ? value.length + index : index);
    }
    if (!value || typeof value !== 'object' || !Object.prototype.hasOwnProperty.call(value, key)) return undefined;
    value = (value as Record<string, unknown>)[key];
  }
  return value;
}
