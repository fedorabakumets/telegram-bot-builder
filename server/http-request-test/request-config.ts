/** @fileoverview Собирает ровно один тестовый HTTP-запрос без сетевых обращений, переходов или изменения переменных. */
import { validateHeaderName, validateHeaderValue } from 'node:http';
import type { Node } from '../../shared/schema/tables/node-schema';
import { HTTP_REQUEST_METHODS } from '../../shared/api-collections/types';
import { sensitiveName } from '../../shared/api-collections/operation-credentials';
import { HttpTestConfigError, httpTestBindings, wire, type HttpTestBindings } from './request-bindings';
import { httpTestUrl } from './request-url';
export { HttpTestConfigError } from './request-bindings';

/** Собирает пары из объекта, массива строк или одной переменной со всей таблицей. */
function fields(raw: string | undefined, bindings: HttpTestBindings) {
  const result = new Map<string, string>();
  if (!raw?.trim()) return result;
  let parsed = bindings.json(raw);
  if (typeof parsed === 'string') {
    try { parsed = JSON.parse(parsed); } catch { throw new HttpTestConfigError(); }
  }
  if (!parsed || typeof parsed !== 'object') throw new HttpTestConfigError();
  const pairs: [unknown, unknown][] = Array.isArray(parsed)
    ? parsed.filter(row => row && typeof row === 'object').map(row => [row.key, row.value])
    : Object.entries(parsed);
  for (const [name, value] of pairs) {
    if (typeof name !== 'string' || !name) continue;
    result.set(name, wire(value));
  }
  return result;
}

/** Отмечает известные секреты из структурированного JSON перед маскировкой ответа. */
function rememberBody(value: unknown, secrets: Set<string>, depth = 0): void {
  if (!value || typeof value !== 'object') return;
  if (depth > 32) throw new HttpTestConfigError();
  for (const [name, item] of Object.entries(value)) {
    if (sensitiveName.test(name) && wire(item)) secrets.add(wire(item));
    else rememberBody(item, secrets, depth + 1);
  }
}

/**
 * Подставляет данные пользователя в конфигурацию одиночного запроса; цикл пагинации не запускается.
 * @param data - Поддерживаемые параметры выбранной HTTP-ноды.
 * @param variables - Тестовые значения этой операции.
 * @param projectBotToken - Токен, принадлежность которого проекту проверил вызывающий обработчик.
 * @returns Готовые параметры транспорта и значения, которые следует скрыть в ответе.
 */
export function resolveHttpTestRequest(data: Partial<Node['data']>, variables: Record<string, unknown> = {}, projectBotToken?: string) {
  if (data.httpRequestBatchEnabled) throw new HttpTestConfigError('BATCH_NOT_SUPPORTED');
  const method = data.httpRequestMethod ?? 'GET';
  if (!HTTP_REQUEST_METHODS.includes(method)) throw new HttpTestConfigError();
  const seconds = data.httpRequestTimeout ?? 30;
  if (!Number.isFinite(seconds) || seconds <= 0) throw new HttpTestConfigError();
  const secrets = new Set<string>();
  const bindings = httpTestBindings(variables, secrets);
  const url = httpTestUrl(data, bindings, projectBotToken, secrets);
  const hints = new Set(data.httpCollectionOperation?.queryParameterHints?.filter(field => field.sensitive).map(field => field.name));
  const headers = new Map<string, string>();
  const extraQuery = new URLSearchParams();
  /** Валидирует значение до передачи его транспорту; заголовки регистронезависимы. */
  function header(name: string, value: string) {
    try { validateHeaderName(name); validateHeaderValue(name, value); } catch { throw new HttpTestConfigError(); }
    headers.set(name.toLowerCase(), value);
    if (value && (sensitiveName.test(name) || /^(?:proxy-authorization|cookie|set-cookie)$/i.test(name))) {
      secrets.add(value);
      if (/^(?:basic|bearer)\s+/i.test(value)) secrets.add(value.replace(/^\S+\s+/, ''));
      if (/^cookie$/i.test(name)) for (const part of value.split(';')) {
        const index = part.indexOf('=');
        if (index >= 0 && part.slice(index + 1).trim()) secrets.add(part.slice(index + 1).trim());
      }
    }
  }
  for (const [name, value] of fields(data.httpRequestQueryParams, bindings)) extraQuery.append(name, value);
  for (const [name, value] of fields(data.httpRequestHeaders, bindings)) header(name, value);
  /** Отдельно сохраняет значения явно настроенной авторизации, в том числе с произвольным именем. */
  function credential(input = '') {
    const value = bindings.text(input);
    if (value) secrets.add(value);
    return value;
  }
  switch (data.httpRequestAuthType) {
    case 'bearer':
      if (data.httpRequestAuthBearerToken) header('Authorization', 'Bearer ' + credential(data.httpRequestAuthBearerToken));
      break;
    case 'basic':
      if (data.httpRequestAuthBasicUsername) {
        const pair = credential(data.httpRequestAuthBasicUsername) + ':' + credential(data.httpRequestAuthBasicPassword);
        header('Authorization', 'Basic ' + Buffer.from(pair).toString('base64'));
      }
      break;
    case 'header':
      if (data.httpRequestAuthHeaderName) header(bindings.text(data.httpRequestAuthHeaderName), credential(data.httpRequestAuthHeaderValue));
      break;
    case 'query':
      if (data.httpRequestAuthQueryName) extraQuery.append(bindings.text(data.httpRequestAuthQueryName), credential(data.httpRequestAuthQueryValue));
      break;
  }
  if (extraQuery.size) url.search += (url.search ? '&' : '?') + extraQuery.toString();
  for (const [name, value] of url.searchParams) if (value && (sensitiveName.test(name) || hints.has(name))) secrets.add(value);
  let body: string | undefined;
  if (['POST', 'PUT', 'PATCH'].includes(method) && data.httpRequestBody) {
    const format = data.httpRequestBodyFormat ?? 'json';
    if (format === 'json') {
      const parsed = bindings.jsonBody(data.httpRequestBody);
      body = JSON.stringify(parsed);
      rememberBody(parsed, secrets);
      if (!headers.has('content-type')) header('Content-Type', 'application/json');
    } else {
      body = bindings.text(data.httpRequestBody);
      if (format === 'form-urlencoded') {
        header('Content-Type', 'application/x-www-form-urlencoded');
        for (const [name, value] of new URLSearchParams(body)) if (value && sensitiveName.test(name)) secrets.add(value);
      } else if (!headers.has('content-type')) header('Content-Type', 'text/plain; charset=utf-8');
    }
  }
  return { url: url.href, method, headers: Object.fromEntries(headers), body, timeoutMs: seconds * 1000, secrets: [...secrets] };
}
