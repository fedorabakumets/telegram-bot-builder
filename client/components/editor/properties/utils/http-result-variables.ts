/** @fileoverview Переменные ответа, статуса и токена пути HTTP-ноды в селекторе проекта. */
import type { Node } from '@shared/schema';
import { readHttpPathTokenOutput } from '@shared/http-path-token-output';
import type { ProjectVariable } from './variables-utils';

/**
 * Добавляет в селектор переменные, которые заполняет HTTP-нода.
 * @param node - Проверяемая нода листа.
 * @param variables - Индекс переменных проекта.
 */
export function collectHttpResultVariables(node: Node, variables: Map<string, ProjectVariable>): void {
  if (node.type !== 'http_request') return;
  const data = node.data;
  const target = `(${data.httpRequestMethod || 'GET'} ${data.httpRequestUrl ?? ''})`;
  const responseKey = `http_response__${node.id}`;
  if (data.httpRequestResponseVariable && !variables.has(responseKey)) {
    variables.set(responseKey, {
      name: data.httpRequestResponseVariable, nodeId: node.id, nodeType: node.type, description: `Ответ HTTP запроса ${target}`,
      ...(data.httpRequestResponseFormat === 'file' ? { mediaType: 'file' } : {}),
    });
  }
  const statusKey = `http_status__${node.id}`;
  if (data.httpRequestStatusVariable && !variables.has(statusKey)) {
    variables.set(statusKey, {
      name: data.httpRequestStatusVariable, nodeId: node.id, nodeType: node.type, description: `Статус-код HTTP запроса ${target}`,
    });
  }
  const token = readHttpPathTokenOutput(data);
  const tokenKey = `http_path_token__${node.id}`;
  if (token && !variables.has(tokenKey)) {
    variables.set(tokenKey, { name: token.name, nodeId: node.id, nodeType: node.type, description: 'Токен из пути HTTP-запроса' });
  }
}
