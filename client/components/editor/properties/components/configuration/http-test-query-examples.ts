/** @fileoverview Примеры OpenAPI для выбранных query-полей разового запроса. */
import type { Node } from '@shared/schema';
import type { OperationTemplate } from '@shared/api-collections/types';
import { editHttpRequestQuery, projectHttpRequestUrl } from './http-request-url-query';
import { httpTestVariableReferences } from './http-test-variable-references';

/**
 * Находит добавленные строки с публичным примером.
 * @param data - Настройки запроса в сценарии.
 * @param guide - Параметры операции из OpenAPI.
 * @returns Имена и тестовые значения в формате query.
 */
export function httpTestQueryExamples(data: Node['data'], guide?: OperationTemplate) {
  const { rows } = projectHttpRequestUrl(data.httpRequestUrl ?? '', data.httpRequestQueryParams ?? '');
  const omitted = new Set(data.httpRequestOmittedParameters?.filter(field => field.in === 'query').map(field => field.name));
  const available = new Set(rows.filter(row => !omitted.has(row.key)).map(row => row.key));
  /** Строки с переменными проверяются с исходным шаблоном, включая составной текст. */
  for (const row of rows) if (httpTestVariableReferences(row.value).length) available.delete(row.key);
  return (guide?.parameters ?? []).flatMap(field =>
    field.in === 'query' && available.has(field.name) && !field.sensitive &&
      field.example !== undefined && field.example !== null && field.example !== ''
      ? [{ name: field.name, value: String(field.example) }] : []);
}

/**
 * Вносит тестовые значения только в копию запроса.
 * @param data - Исходные данные ноды.
 * @param values - Тестовые значения выбранных query-полей.
 * @returns Черновик запроса для отправки на проверку.
 */
export function applyHttpTestQueryExamples(data: Node['data'], values: ReadonlyMap<string, string>): Node['data'] {
  if (!values.size) return data;
  const url = data.httpRequestUrl ?? '';
  const query = data.httpRequestQueryParams ?? '';
  const { rows } = projectHttpRequestUrl(url, query);
  const filled = rows.map(row => values.has(row.key)
    ? { ...row, value: values.get(row.key)! } : row);
  return { ...data, ...editHttpRequestQuery(url, query, JSON.stringify(filled)) };
}
