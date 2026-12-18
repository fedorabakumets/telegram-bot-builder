/**
 * @fileoverview Миграция legacy message-based input в отдельные `input`-узлы.
 *
 * При загрузке проекта этот модуль находит `message`-узлы со старыми полями
 * включённого сбора ответа и создаёт для них отдельный `input`-узел, если связка ещё
 * не была перенесена. Источник данных при этом не затирается: legacy-поля
 * остаются на `message`, чтобы не потерять обратную совместимость.
 */

import { Node } from '@shared/schema';
import {
  createInputNodeFromMessage,
  hasLegacyMessageInput,
  resolveLegacyInputVariable,
} from '../../../properties/utils/linked-input-node';

/**
 * Мигрирует старую message-based модель сбора ответа в отдельные `input`-узлы.
 *
 * Для каждого `message`:
 * - проверяет явное включение legacy-сбора, игнорируя оставшиеся параметры выключенного ввода
 * - пропускает узлы, у которых уже есть связанный `input`
 * - создаёт новый `input`-узел на основе старых данных
 * - связывает `message` с новым `input` через `autoTransitionTo`
 * - сохраняет исходные legacy-поля на `message`
 *
 * @param {Node[]} nodes - Исходный список узлов листа.
 * @param otherNodes - Узлы остальных листов для проверки межлистовых переходов.
 * @returns {Node[]} Новый список узлов с добавленными `input`-узлами.
 */
export function migrateLegacyMessageInputToLinkedInputs(nodes: Node[], otherNodes: Node[] = []): Node[] {
  const migratedNodes = nodes.map((node) => ({ ...node, data: { ...(node.data as any) } })) as Node[];
  const appendedNodes: Node[] = [];
  let offsetIndex = 0;

  /** Переход на обычный узел старой схемы переносится в поле цели нового ввода. */
  const allNodes = [...otherNodes, ...nodes];
  const targets = new Map(allNodes.map(node => [node.id, node.type]));
  /** В старых снимках после разрыва связи отдельный ввод остаётся на холсте. */
  const linked = new Set(allNodes.map(node => node.data.autoTransitionTo));
  const detached = allNodes.filter(node => node.type === 'input' && node.id.startsWith('input-')
    && !linked.has(node.id) && node.data.inputVariable && node.data.inputTargetNodeId);

  for (let index = 0; index < migratedNodes.length; index += 1) {
    const node = migratedNodes[index];
    if (node.type !== 'message') continue;
    if (node.data.inputMigrated || !hasLegacyMessageInput(node)) continue;

    const linkedNodeId = node.data.autoTransitionTo;
    /** Не восстанавливаем явно выключенный переход и не создаём второй ввод для той же переменной и цели. */
    if (!linkedNodeId && node.data.enableAutoTransition === false && detached.some(input =>
      input.data.inputTargetNodeId === node.data.inputTargetNodeId &&
      input.data.inputVariable === resolveLegacyInputVariable(node, input.data.inputType || 'any')
    )) {
      node.data.inputMigrated = true;
      continue;
    }
    if (linkedNodeId) {
      /** Отсутствующая цель могла быть удалена. Сохраняем ссылку до явного выбора пользователя. */
      const target = targets.get(linkedNodeId);
      if (!target) continue;
      if (target === 'input') {
        node.data.inputMigrated = true;
        continue;
      }
    }

    const inputNode = createInputNodeFromMessage(node, offsetIndex);
    offsetIndex += 1;
    appendedNodes.push(inputNode);

    migratedNodes[index] = {
      ...node,
      data: {
        ...(node.data as any),
        collectUserInput: true,
        inputMigrated: true,
        enableAutoTransition: true,
        autoTransitionTo: inputNode.id,
      },
    } as Node;
  }

  return [...migratedNodes, ...appendedNodes];
}
