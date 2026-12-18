/** @fileoverview Однократный перенос старых условных сообщений в отдельные узлы сценария. */
import { Node } from '@shared/schema';
import { nanoid } from 'nanoid';
import type { ConditionBranch } from '@shared/types/condition-node';
import { createMessageNodeForCondition } from '../../../properties/components/synonyms/condition-message-node-factory';

/**
 * Преобразует объект условия из conditionalMessages в ветку узла condition.
 *
 * @param {any} cond - Объект условия из conditionalMessages
 * @returns {ConditionBranch} Ветка для узла condition
 */
function mapConditionToBranch(cond: any): ConditionBranch {
  const varLabel = (cond.variableNames && cond.variableNames[0]) || cond.variableName || '';
  const target = `msg-cond-${cond.id}`;

  switch (cond.condition) {
    case 'user_data_exists':
      return { id: cond.id, label: varLabel || 'Заполнено', operator: 'filled', value: '', target };
    case 'user_data_not_exists':
      return { id: cond.id, label: 'Не заполнено', operator: 'empty', value: '', target };
    case 'user_data_equals':
      return { id: cond.id, label: `= ${cond.expectedValue || ''}`, operator: 'equals', value: cond.expectedValue || '', target };
    case 'first_time':
      return { id: cond.id, label: 'Первый раз', operator: 'filled', value: '', target };
    case 'returning_user':
      return { id: cond.id, label: 'Возвращается', operator: 'filled', value: '', target };
    default:
      return { id: cond.id, label: varLabel || cond.condition, operator: 'filled', value: '', target };
  }
}

/**
 * Переносит условия один раз, сохраняя редакторские изменения и удаление узлов.
 * @param nodes - Узлы активного листа.
 * @param otherNodes - Узлы остальных листов для поиска уже перенесённых условий.
 * @returns Узлы активного листа с отметкой переноса и недостающими ветками старого формата.
 */
export function migrateConditionalMessagesToConditionNodes(nodes: Node[], otherNodes: Node[] = []): Node[] {
  const result = [...nodes];
  const newNodes: Node[] = [];
  const existingIds = new Set<string>();
  const conditionSources = new Set<string>();
  const messageSources = new Set<string>();
  for (const node of [...nodes, ...otherNodes]) {
    existingIds.add(node.id);
    const data = node.data as any;
    if (node.type === 'condition' && data.sourceNodeId) conditionSources.add(data.sourceNodeId);
    /** В старых сохранениях после удаления всей ветки остаётся ссылка триггера на вынесенное условие. */
    if (data.sourceNodeId && typeof data.autoTransitionTo === 'string' && data.autoTransitionTo.startsWith('cond-sync-')) {
      conditionSources.add(data.sourceNodeId);
    }
    if (node.type === 'message' && data.condSourceId) messageSources.add(data.condSourceId);
  }

  for (let index = 0; index < nodes.length; index++) {
    const node = nodes[index];
    const data = node.data as any;
    if (!data.enableConditionalMessages || data.conditionalMessagesMigrated) continue;
    const conditions: any[] = data.conditionalMessages || [];
    if (!conditions.length) continue;

    // Исходный узел мог уже получить новый переход при обработке предыдущего условия.
    result[index] = {
      ...result[index],
      data: { ...result[index].data, conditionalMessagesMigrated: true },
    };
    // У старых проектов отметки нет. Даже одно оставшееся сообщение означает,
    // что пользователь мог удалить условие или перенести его на другой лист.
    if (conditionSources.has(node.id) || conditions.some(cond =>
      existingIds.has(`msg-cond-${cond.id}`) || messageSources.has(cond.id)
    )) continue;

    const conditionalMessages = Array.from(new Map(conditions.map(cond => [cond.id, cond] as const)).values());
    conditionSources.add(node.id);
    /** ID нового узла condition */
    const conditionNodeId = `cond-sync-${nanoid(8)}`;

    /** Ветки из условий */
    const branches: ConditionBranch[] = conditionalMessages.map(mapConditionToBranch);

    /**
     * Ветка else указывает на исходный узел — он отправляется,
     * если ни одно из условий не выполнено
     */
    const elseBranch: ConditionBranch = { id: 'else', label: 'Иначе', operator: 'else', value: '', target: node.id };
    branches.push(elseBranch);

    /** Переменная из первого условия — используется как основная переменная узла condition.
     *  Если в условии нет явной переменной — берём inputVariable исходного узла
     *  (поле "Сохранить в: ..." из секции текстового ввода). */
    const firstCond = conditionalMessages[0];
    const primaryVariable = (firstCond?.variableNames && firstCond.variableNames[0])
      || firstCond?.variableName
      || data.inputVariable
      || '';

    /** Узел condition */
    const conditionNode: Node = {
      id: conditionNodeId,
      type: 'condition',
      position: {
        x: node.position.x + 300,
        y: node.position.y - 100,
      },
      data: {
        variable: primaryVariable,
        branches,
        sourceNodeId: node.id,
      } as any,
    };

    newNodes.push(conditionNode);

    /**
     * Перенаправляем триггеры: узлы, ведущие к исходному узлу (autoTransitionTo === node.id),
     * теперь должны вести к condition-узлу, чтобы сначала выполнялось ветвление
     */
    for (let i = 0; i < result.length; i++) {
      const n = result[i];
      if ((n.data as any)?.autoTransitionTo === node.id) {
        result[i] = {
          ...n,
          data: {
            ...(n.data as any),
            autoTransitionTo: conditionNodeId,
          },
        };
      }
    }

    // Создаём узлы message для каждого условия
    conditionalMessages.forEach((cond, index) => {
      const messageNode = createMessageNodeForCondition(cond, conditionNodeId, node, index);
      existingIds.add(messageNode.id);
      newNodes.push(messageNode);
    });
  }

  return [...result, ...newNodes];
}
