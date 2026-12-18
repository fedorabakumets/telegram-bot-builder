/** @fileoverview Независимые переходы тела и завершения цикла. */
import type { Node } from '@shared/schema';

/**
 * Изменяет только выбранный выход, даже если цели двух выходов совпадают.
 * @param node - Исходный цикл
 * @param port - Идентификатор выхода на холсте
 * @param target - ID цели или пустая строка для удаления связи
 * @returns Узел с обновлённым переходом
 */
export function setLoopTarget(node: Node, port: string | undefined, target: string): Node {
  if (node.type !== 'loop') return node;
  if (port === 'loop-body') {
    return { ...node, data: { ...node.data, autoTransitionTo: target, enableAutoTransition: !!target } };
  }
  if (port === 'loop-after') {
    const data = { ...node.data, afterLoopTo: target };
    return { ...node, data };
  }
  return node;
}
