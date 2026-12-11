/**
 * @fileoverview Рендерер шаблона http-request — HTTP запрос к внешнему API.
 * @module templates/http-request/http-request.renderer
 */

import type { Node } from '@shared/schema';
import { getHttpErrorRouting } from '../../bot-generator/core/http-error-routing';
import type { HttpRequestTemplateParams, HttpRequestMethod } from './http-request.params';
import { boundHttpPath } from './http-request-path';
import { httpRequestParamsSchema, httpRequestMethodSchema } from './http-request.schema';
import { renderPartialTemplate } from '../template-renderer';

/** Контекст всего графа для разрешения автоперехода */
export interface HttpRequestNodeContext {
  /** Все узлы графа для проверки существования целевого узла */
  allNodes?: Node[];
}

/**
 * Проверяет корректность HTTP метода.
 * @param value - проверяемое значение
 * @returns true, если значение является допустимым HttpRequestMethod
 */
function isHttpRequestMethod(value: unknown): value is HttpRequestMethod {
  return httpRequestMethodSchema.safeParse(value).success;
}

/**
 * Преобразует узел графа в параметры шаблона http_request.
 * @param node - узел графа бота
 * @param context - контекст графа (все узлы) для разрешения автоперехода
 * @returns параметры шаблона
 */
export function nodeToHttpRequestParams(node: Node, context?: HttpRequestNodeContext): HttpRequestTemplateParams {
  const data = node.data as any;
  const autoTransitionTo = typeof data?.autoTransitionTo === 'string'
    ? data.autoTransitionTo.trim()
    : '';
  const autoTransitionTargetExists = autoTransitionTo
    ? (context?.allNodes ?? []).some((n) => n.id === autoTransitionTo)
    : false;
  const errorRouting = getHttpErrorRouting(node);

  return {
    nodeId: node.id,
    safeName: node.id.replace(/[^a-zA-Z0-9_]/g, '_'),
    url: typeof data?.httpRequestUrl === 'string' ? data.httpRequestUrl : '',
    boundPath: boundHttpPath(node.data),
    method: isHttpRequestMethod(data?.httpRequestMethod) ? data.httpRequestMethod : 'GET',
    headers: typeof data?.httpRequestHeaders === 'string' ? data.httpRequestHeaders : '',
    body: typeof data?.httpRequestBody === 'string' ? data.httpRequestBody : '',
    timeout: typeof data?.httpRequestTimeout === 'number' ? data.httpRequestTimeout : 30,
    responseVariable: typeof data?.httpRequestResponseVariable === 'string' ? data.httpRequestResponseVariable : 'response',
    statusVariable: typeof data?.httpRequestStatusVariable === 'string' ? data.httpRequestStatusVariable : '',
    autoTransitionTo,
    autoTransitionTargetExists,
    routingMode: errorRouting ? 'success_error' : 'after_request',
    errorTarget: errorRouting?.target,
    errorTargetExists: Boolean(errorRouting?.target && context?.allNodes?.some(n => n.id === errorRouting.target)),
    authType: data?.httpRequestAuthType || 'none',
    authBearerToken: data?.httpRequestAuthBearerToken || '',
    authBasicUsername: data?.httpRequestAuthBasicUsername || '',
    authBasicPassword: data?.httpRequestAuthBasicPassword || '',
    authHeaderName: data?.httpRequestAuthHeaderName || '',
    authHeaderValue: data?.httpRequestAuthHeaderValue || '',
    authQueryName: data?.httpRequestAuthQueryName || '',
    authQueryValue: data?.httpRequestAuthQueryValue || '',
    queryParams: data?.httpRequestQueryParams || '',
    bodyFormat: data?.httpRequestBodyFormat || 'json',
    responseFormat: data?.httpRequestResponseFormat || (typeof data?.httpRequestUrl === 'string' && data.httpRequestUrl.includes('.xml') ? 'xml' : 'autodetect'),
    ignoreHttpErrors: !!data?.httpRequestIgnoreHttpErrors,
    ignoreSsl: !!data?.httpRequestIgnoreSsl,
    followRedirects: data?.httpRequestFollowRedirects !== false,
    enablePagination: !!data?.httpRequestEnablePagination,
    paginationMode: data?.httpRequestPaginationMode === 'fetch_all' ? 'fetch_all' : 'interactive',
    paginationOffsetVar: typeof data?.httpRequestPaginationOffsetVar === 'string' ? data.httpRequestPaginationOffsetVar : '',
    paginationTotalField: typeof data?.httpRequestPaginationTotalField === 'string' ? data.httpRequestPaginationTotalField : 'count',
    paginationItemsField: typeof data?.httpRequestPaginationItemsField === 'string' ? data.httpRequestPaginationItemsField : 'items',
    paginationLimit: typeof data?.httpRequestPaginationLimit === 'number' ? data.httpRequestPaginationLimit : 10,
    paginationMaxPages: typeof data?.httpRequestPaginationMaxPages === 'number' ? data.httpRequestPaginationMaxPages : 20,
    responseJsonPath: typeof data?.httpRequestResponseJsonPath === 'string' ? data.httpRequestResponseJsonPath : '',
    responseExtractTo: typeof data?.httpRequestResponseExtractTo === 'string' ? data.httpRequestResponseExtractTo : '',
    enableBatch: !!data?.httpRequestBatchEnabled,
    batchSource: typeof data?.httpRequestBatchSource === 'string' ? data.httpRequestBatchSource : '',
    batchItemVar: typeof data?.httpRequestBatchItemVar === 'string' ? data.httpRequestBatchItemVar : 'item',
    batchResultVariable: typeof data?.httpRequestBatchResultVariable === 'string' ? data.httpRequestBatchResultVariable : '',
    batchResultFields: Array.isArray(data?.httpRequestBatchResultFields) ? data.httpRequestBatchResultFields : [],
  };
}

/**
 * Генерирует Python-код из параметров шаблона http_request.
 * @param params - параметры шаблона
 * @returns сгенерированный Python-код
 */
export function generateHttpRequest(params: HttpRequestTemplateParams): string {
  const validated = httpRequestParamsSchema.parse(params);
  return renderPartialTemplate('http-request/http-request.py.jinja2', validated);
}

/**
 * Генерирует общие функции сериализации полей и сборки query-строки для HTTP-обработчиков.
 * @returns Python-функции для заголовков, query-параметров и постраничных запросов.
 */
export function generateHttpRequestFields(): string {
  return renderPartialTemplate('http-request/request-fields.py.jinja2', {});
}

/**
 * Генерирует Python-код из узла графа.
 * @param node - узел графа бота
 * @param context - контекст графа (все узлы) для разрешения автоперехода
 * @returns сгенерированный Python-код
 */
export function generateHttpRequestFromNode(node: Node, context?: HttpRequestNodeContext): string {
  return generateHttpRequest(nodeToHttpRequestParams(node, context));
}
