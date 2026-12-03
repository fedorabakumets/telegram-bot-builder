/** @fileoverview Создание обычной HTTP-ноды с настройками и подписью операции из коллекции проекта. */
import { HTTP_REQUEST_METHODS, type CollectionMeta, type OperationTemplate } from '@shared/api-collections/types';
import type { ComponentDefinition } from '@shared/schema';
import { httpRequestNode } from '../sidebar/massive/http-request/http-request-node';
import { operationInputs } from './operation-inputs';
import { queryParameterHints } from './operation-card-fields';

/**
 * Присоединяет путь к серверу операции, сохраняя переменные и строку запроса сервера.
 * @param operation - Операция с уже разрешённым приоритетом своего, путевого и общего сервера.
 * @returns Адрес для ноды и подсказка о ручной настройке.
 */
function operationAddress(operation: OperationTemplate) {
  const server = operation.servers[0] ?? '';
  const base = server.split('#', 1)[0];
  const queryAt = base.indexOf('?');
  const originPath = queryAt < 0 ? base : base.slice(0, queryAt);
  const query = queryAt < 0 ? '' : base.slice(queryAt);
  const path = operation.path.replace(/^\/+/, '');
  const url = originPath.replace(/\/+$/, '') + '/' + path + query;
  const literal = url.replace(/\{[\p{L}\p{N}_.-]+\}/gu, 'parameter');
  if (/[{}\u0000-\u0020\u007f"\\]/u.test(literal)) {
    return { url: '', warning: 'Проверьте символы шаблона и задайте адрес сервера вручную.' };
  }
  if (!/^https?:\/\//i.test(url)) return { url, warning: 'Дополните относительный адрес полным URL сервера в свойствах ноды.' };
  return { url };
}

/**
 * Сообщает, какие части описания потребуется настроить после добавления ноды.
 * @param operation - Параметры выбранного вызова.
 * @returns Подсказки для интерфейса палитры.
 */
export function operationTemplateWarnings(operation: OperationTemplate): string[] {
  const { warning } = operationAddress(operation);
  const { warnings } = operationInputs(operation);
  return warning ? [warning, ...warnings] : warnings;
}

/**
 * Переносит проверенное описание операции в стандартный компонент редактора без выполнения запроса.
 * @param collection - Коллекция текущего проекта.
 * @param operation - Параметры из точечного маршрута этой коллекции.
 * @returns Компонент для штатного добавления на холст.
 */
export function buildCollectionComponent(collection: CollectionMeta, operation: OperationTemplate): ComponentDefinition {
  const method = HTTP_REQUEST_METHODS.find(value => value === operation.method);
  if (!method) throw new Error('В описании операции указан неизвестный HTTP-метод.');
  const inputs = operationInputs(operation);
  const hints = queryParameterHints(operation);
  const source = {
    collectionId: collection.id, collectionTitle: collection.title, method, path: operation.path,
    ...(hints.length > 0 && { queryParameterHints: hints }),
    ...(operation.summary && { summary: operation.summary }),
    ...(operation.operationId && { operationId: operation.operationId }),
    ...(inputs.optionalParameters.length > 0 && { optionalParameters: inputs.optionalParameters }),
  };
  return {
    ...httpRequestNode,
    name: operation.summary || operation.operationId || `${method} ${operation.path}`,
    defaultData: {
      ...httpRequestNode.defaultData,
      httpRequestMethod: method,
      httpRequestUrl: operationAddress(operation).url,
      httpRequestBodyFormat: inputs.bodyFormat,
      httpRequestBody: inputs.body,
      httpRequestHeaders: inputs.headers,
      httpRequestQueryParams: inputs.query,
      httpCollectionOperation: source,
    },
  };
}
