/** @fileoverview Подстановка примеров OpenAPI только в черновик тестовых переменных. */
import type { Node } from '@shared/schema';
import type { OperationBodyField, OperationEnumValue, OperationTemplate } from '@shared/api-collections/types';
import { splitHttpPathUrl } from '@shared/http-request-path';
import { httpTestAuthSources, httpTestVariableReferences } from './http-test-variable-references';

/** Читает JSON конфигурации, позволяя остальной форме обработать ошибочный ввод. */
function readJson(value?: string): unknown {
  try { return value ? JSON.parse(value) : undefined; } catch { return undefined; }
}

/**
 * Находит переменные, привязанные к полям с публичными примерами.
 * @param data - Текущие поля ноды.
 * @param guide - Описание операции из коллекции.
 * @returns JSON для редактора разовой проверки.
 */
export function httpTestExamples(data: Node['data'], guide?: OperationTemplate): string {
  const variables = new Map<string, OperationEnumValue>();
  const references = new Set<string>();
  const conflicts = new Set<string>();
  /** Для целой ссылки использует пример поля, для составной собирает только имена. */
  function add(value: unknown, field?: OperationBodyField) {
    const names = httpTestVariableReferences(value);
    for (const name of names) if (!/^bot_token(?:$|[.\[])/i.test(name)) references.add(name);
    if (!field || field.sensitive || field.example === undefined || typeof value !== 'string') return;
    const [name] = names;
    if (!name || value !== `{${name}}` || /^(?:token|bot_token)(?:$|[.\[])/i.test(name)) return;
    if (variables.has(name) && variables.get(name) !== field.example) conflicts.add(name);
    variables.set(name, field.example);
  }
  /** Сопоставляет таблицу запроса с описанными полями той же части HTTP. */
  function addTable(raw: unknown, fields: readonly OperationBodyField[], omitted = new Set<string>()) {
    const byName = new Map(fields.map(field => [field.name, field]));
    if (Array.isArray(raw)) {
      for (const row of raw) if (row && typeof row.key === 'string' && !omitted.has(row.key)) {
        add(row.key);
        add(typeof row.value === 'object' ? JSON.stringify(row.value) : row.value, byName.get(row.key));
      }
    } else if (raw && typeof raw === 'object') {
      for (const [name, value] of Object.entries(raw)) if (!omitted.has(name)) {
        add(name);
        add(typeof value === 'object' ? JSON.stringify(value) : value, byName.get(name));
      }
    } else add(raw);
  }
  const parameters = guide?.parameters ?? [];
  const query = parameters.filter(field => field.in === 'query');
  const { prefix, pathname, suffix } = splitHttpPathUrl(data.httpRequestUrl ?? '');
  const omitted = new Set(data.httpRequestOmittedParameters?.filter(field => field.in === 'query').map(field => field.name));
  addTable(Object.fromEntries([...new URLSearchParams(suffix.split('#', 1)[0])].filter(([key]) => !omitted.has(key))), query);
  add(prefix);
  add(/^https:\/\/api\.telegram\.org(?::443)?$/i.test(prefix) ? pathname.replace(/^\/bot\{token\}\//, '/bot/') : pathname);
  addTable(readJson(data.httpRequestQueryParams) ?? data.httpRequestQueryParams, query, omitted);
  addTable(readJson(data.httpRequestHeaders) ?? data.httpRequestHeaders, parameters.filter(field => field.in === 'header'));
  if (['POST', 'PUT', 'PATCH'].includes(data.httpRequestMethod ?? 'GET')) {
    addTable(readJson(data.httpRequestBody) ?? data.httpRequestBody, guide?.requestBody?.fields ?? []);
  }
  for (const source of httpTestAuthSources(data)) add(source);
  const pathValues = new Map(data.httpRequestPathValues?.map(row => [row.name, row.value]));
  for (const field of parameters) {
    if (field.in !== 'path') continue;
    const placeholder = '{' + field.name + '}';
    if (field.name === 'token' && /^https:\/\/api\.telegram\.org(?::443)?$/i.test(prefix)) continue;
    const value = pathValues.get(field.name) || placeholder;
    if (pathname.includes(value)) add(value, field);
  }
  for (const name of conflicts) variables.delete(name);
  for (const name of references) if (!variables.has(name)) variables.set(name, null);
  return variables.size ? JSON.stringify(Object.fromEntries(variables), null, 2) : '';
}
