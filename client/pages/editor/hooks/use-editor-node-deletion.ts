/** @fileoverview Атомарное удаление узлов без повторной миграции удалённых связей. */
import { useCallback } from 'react';
import type { Node } from '@shared/schema';
import { clearDeletedHttpTargets } from '@shared/sheets/node-references';
import { clearKeyboardNodeId, getKeyboardNodeId } from '@/components/editor/canvas/canvas-node/keyboard-connection';

/** Зависимости удаления текущего листа. */
interface Options {
  /** Снимок перед пользовательской командой. */ saveToHistory: () => void;
  /** Применяет преобразование к последнему состоянию узлов. */ updateNodes: (update: (nodes: Node[]) => Node[]) => void;
  /** Записывает одну команду в журнал. */ log: (type: 'delete', description: string) => void;
  /** Одиночное выделение текущего листа. */ selectedId: string | null;
  /** Снимает одиночное выделение. */ select: (id: string | null) => void;
}

/**
 * Находит источники до удаления узлов и отмечает завершённые переносы старых настроек.
 * @param nodes - Состояние листа до удаления.
 * @param deleted - Идентификаторы узлов команды.
 * @returns Оставшиеся узлы с очищенными привязками.
 */
export function removeEditorNodes(nodes: Node[], deleted: ReadonlySet<string>): Node[] {
  const byId = new Map(nodes.map(node => [node.id, node]));
  const conditionSources = new Set<string>();
  const commandSources = new Set<string>();
  const synonymSources = new Set<string>();
  for (const node of nodes) {
    if (!deleted.has(node.id)) continue;
    const { sourceNodeId, autoTransitionTo } = node.data;
    if (node.type === 'condition' && sourceNodeId) conditionSources.add(sourceNodeId);
    /** Переход старого триггера мог вести через вынесенное в отдельный узел условие. */
    const target = autoTransitionTo && byId.get(autoTransitionTo);
    const source = sourceNodeId || (target && target.type === 'condition' && target.data.sourceNodeId) || autoTransitionTo;
    if (!source) continue;
    const original = byId.get(source)?.data;
    if (node.type === 'command_trigger' && (sourceNodeId || !node.data.command || original?.command === node.data.command)) {
      commandSources.add(source);
    }
    if (node.type === 'text_trigger' && (sourceNodeId || !node.data.textSynonyms?.length
      || node.data.textSynonyms.some(text => original?.synonyms?.includes(text)))) {
      synonymSources.add(source);
    }
  }
  return nodes.filter(node => !deleted.has(node.id)).map(node => {
    const remaining = clearDeletedHttpTargets(node, deleted);
    const { data, id } = remaining;
    const patch: Partial<Node['data']> = {};
    if (conditionSources.has(id) && data.conditionalMessages?.length) patch.conditionalMessagesMigrated = true;
    if (commandSources.has(id) && data.command?.trim()) patch.commandTriggerMigrated = true;
    if (synonymSources.has(id) && data.synonyms?.length) patch.synonymsMigrated = true;
    if (node.type === 'message' && data.autoTransitionTo && deleted.has(data.autoTransitionTo)
      && byId.get(data.autoTransitionTo)?.type === 'input') {
      patch.enableAutoTransition = false;
      patch.autoTransitionTo = undefined;
      if (data.collectUserInput) {
        patch.collectUserInput = false;
        patch.inputMigrated = true;
      }
    }
    const keyboardId = getKeyboardNodeId(data);
    if (keyboardId && deleted.has(keyboardId)) {
      if (data.buttons?.length) patch.keyboardMigrated = true;
      return { ...remaining, data: { ...clearKeyboardNodeId(data), ...patch } };
    }
    return Object.keys(patch).length ? { ...remaining, data: { ...data, ...patch } } : remaining;
  });
}

/** Выполняет удаление одним обновлением независимо от числа выделенных узлов. */
export function useEditorNodeDeletion({ saveToHistory, updateNodes, log, selectedId, select }: Options) {
  const deleteNodes = useCallback((ids: string[]) => {
    const deleted = new Set(ids);
    if (!deleted.size) return;
    saveToHistory();
    log('delete', `Удалено узлов: ${deleted.size}`);
    updateNodes(nodes => removeEditorNodes(nodes, deleted));
    if (selectedId && deleted.has(selectedId)) select(null);
  }, [saveToHistory, updateNodes, log, selectedId, select]);
  /** Одиночное удаление использует ту же атомарную команду и очистку привязок. */
  const deleteNode = useCallback((id: string) => deleteNodes([id]), [deleteNodes]);
  return { deleteNode, deleteNodes };
}
