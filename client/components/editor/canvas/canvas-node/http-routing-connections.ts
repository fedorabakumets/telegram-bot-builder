/** @fileoverview Связи портов успеха и ошибки одиночного HTTP-запроса на холсте. */
import type { Node } from '@/types/bot';
import { buttonPortKey } from './button-port-key';
import { HTTP_ERROR_PORT_COLOR, PORT_COLORS } from './port-colors';

/** Идентификаторы строк, от которых начинаются линии двух исходов HTTP. */
export type HttpRoutingPort = 'http_success' | 'http_error';

/** Оформление результатов запроса на межлистовой линии и в её подсказке. */
export const HTTP_ROUTE_LABELS = {
  http_success: { color: PORT_COLORS['auto-transition'], label: 'Успех' },
  http_error: { color: HTTP_ERROR_PORT_COLOR, label: 'Ошибка' },
};

/** Проверяет, что HTTP-узел показывает две независимо настраиваемые цели. */
export function hasHttpRoutingPorts(node: Node) {
  return node.type === 'http_request' && node.data?.httpRequestRoutingMode === 'success_error' && !node.data.httpRequestBatchEnabled;
}

/** Одна сохранённая цель с типом перехода и соответствующей строкой карточки. */
interface HttpRoutingLink {
  /** Идентификатор целевого узла на любом листе. */
  target: string;
  /** Штатный тип линии и жеста. */
  type: 'auto-transition' | 'button-goto';
  /** Идентификатор измеряемого исхода. */
  port: HttpRoutingPort;
}

/**
 * Читает зарегистрированные цели HTTP-запроса независимо от принадлежности листу.
 * @param node - Узел со штатным успехом и отдельной целью ошибки.
 * @returns Исходы с непустыми целями либо пустой список для обычного режима.
 */
export function httpRoutingLinks(node: Node): HttpRoutingLink[] {
  const links: HttpRoutingLink[] = [];
  if (!hasHttpRoutingPorts(node)) return links;
  if (node.data.autoTransitionTo) links.push({ target: node.data.autoTransitionTo, type: 'auto-transition', port: 'http_success' });
  if (node.data.httpRequestErrorTarget) links.push({ target: node.data.httpRequestErrorTarget, type: 'button-goto', port: 'http_error' });
  return links;
}

/** Записывает результат перетаскивания красного порта, пока узел находится в раздельном режиме. */
export function connectHttpErrorPort(node: Node, target: string): Node {
  return hasHttpRoutingPorts(node) ? { ...node, data: { ...node.data, httpRequestErrorTarget: target } } : node;
}

/** Удаляет только выбранную связь ошибки, в том числе если оба порта подключены к одной цели. */
export function disconnectHttpErrorPort(node: Node, target: string): Node {
  if (!hasHttpRoutingPorts(node) || node.data.httpRequestErrorTarget !== target) return node;
  const data = { ...node.data };
  delete data.httpRequestErrorTarget;
  return { ...node, data };
}

/**
 * Находит точное начало линии либо положение соответствующей строки в обзорной карточке.
 * @param nodeId - Исходный узел.
 * @param port - Координатный идентификатор строки исхода.
 * @param width - Ширина карточки.
 * @param height - Высота карточки.
 * @param offsets - Измеренные позиции в системе координат карточки.
 * @returns Координаты центра точки выхода.
 */
export function httpRoutingOffset(nodeId: string, port: HttpRoutingPort, width: number, height: number,
  offsets?: ReadonlyMap<string, { x: number; y: number }>) {
  return offsets?.get(buttonPortKey(nodeId, port)) ?? { x: width + 6, y: height - (port === 'http_success' ? 42 : 18) };
}
