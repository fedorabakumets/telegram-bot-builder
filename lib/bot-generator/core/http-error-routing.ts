/** @fileoverview Выбор ошибочного выхода HTTP-ноды для исполняемого графа и Python-шаблона. */
import type { Node } from '@shared/schema';

/**
 * Возвращает настройку раздельных выходов одиночного HTTP-запроса, включая пустую цель ошибки.
 * @param node - Узел из текущего проекта.
 * @returns Настройка активного выхода ошибки либо undefined для единого выхода.
 */
export function getHttpErrorRouting(node: Node) {
  const data = node.data;
  if (node.type !== 'http_request' || data?.httpRequestRoutingMode !== 'success_error' || data.httpRequestBatchEnabled) return;
  return { target: typeof data.httpRequestErrorTarget === 'string' ? data.httpRequestErrorTarget.trim() : '' };
}
