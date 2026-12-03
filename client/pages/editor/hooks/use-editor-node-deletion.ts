/** @fileoverview Единая атомарная команда удаления группы с историей и очисткой привязок клавиатуры. */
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

/** Выполняет удаление одним обновлением независимо от числа выделенных узлов. */
export function useEditorNodeDeletion({ saveToHistory, updateNodes, log, selectedId, select }: Options) {
  const deleteNodes = useCallback((ids: string[]) => {
    const deleted = new Set(ids);
    if (!deleted.size) return;
    saveToHistory();
    log('delete', `Удалено узлов: ${deleted.size}`);
    updateNodes(nodes => nodes.filter(node => !deleted.has(node.id)).map(node => {
      const remaining = clearDeletedHttpTargets(node, deleted);
      return deleted.has(getKeyboardNodeId(remaining.data) ?? '')
        ? { ...remaining, data: clearKeyboardNodeId(remaining.data) } : remaining;
    }));
    if (selectedId && deleted.has(selectedId)) select(null);
  }, [saveToHistory, updateNodes, log, selectedId, select]);
  /** Одиночное удаление использует ту же атомарную команду и очистку привязок. */
  const deleteNode = useCallback((id: string) => deleteNodes([id]), [deleteNodes]);
  return { deleteNode, deleteNodes };
}
