/** @fileoverview Поля ссылок сценария при переносе и очистка переходов HTTP-ноды на удалённые цели. */
import type { CanvasSheet, Node } from '../schema';

/** Простые поля, в которых дублирование и перенос листа заменяют идентификаторы нод. */
export const SHEET_NODE_REFERENCE_FIELDS = [
  'inputTargetNodeId', 'targetNodeId', 'next_node_id', 'nextNodeId',
  'autoNavigateTarget', 'fallbackTarget', 'autoTransitionTo', 'httpRequestErrorTarget',
  'sourceNodeId', 'keyboardNodeId', 'sourceMessageNodeId',
  'refundEmptyTarget', 'refundNotFoundTarget', 'refundAlreadyRefundedTarget',
] as const;

/**
 * Отсоединяет только те выходы HTTP-ноды, чьи цели удалены данной командой.
 * @param node - Оставшаяся нода.
 * @param deleted - Идентификаторы удалённых целей.
 * @returns Исходная нода либо копия с очищенными ссылками.
 */
export function clearDeletedHttpTargets(node: Node, deleted: ReadonlySet<string>): Node {
  if (node?.type !== 'http_request' || !node.data) return node;
  const { autoTransitionTo, httpRequestErrorTarget } = node.data;
  const success = !!autoTransitionTo && deleted.has(autoTransitionTo);
  const error = !!httpRequestErrorTarget && deleted.has(httpRequestErrorTarget);
  if (!success && !error) return node;
  const data = { ...node.data };
  if (success) {
    delete data.autoTransitionTo;
    data.enableAutoTransition = false;
  }
  if (error) delete data.httpRequestErrorTarget;
  return { ...node, data };
}

/**
 * Убирает HTTP-переходы на ноды удалённого листа, сохраняя цели с тем же ID на оставшихся листах.
 * @param sheets - Листы, оставшиеся в проекте.
 * @param removed - Удалённый лист.
 * @returns Листы с очищенными ссылками на исчезнувшие цели.
 */
export function clearRemovedSheetHttpTargets(sheets: CanvasSheet[], removed?: CanvasSheet): CanvasSheet[] {
  const deleted = new Set(removed?.nodes?.map(node => node.id));
  if (!deleted.size) return sheets;
  for (const sheet of sheets) for (const node of sheet.nodes ?? []) deleted.delete(node.id);
  if (!deleted.size) return sheets;
  return sheets.map(sheet => {
    const nodes = sheet.nodes?.map(node => clearDeletedHttpTargets(node, deleted));
    return nodes?.some((node, i) => node !== sheet.nodes[i]) ? { ...sheet, nodes } : sheet;
  });
}
