/**
 * @fileoverview Хук обработчиков узлов редактора
 *
 * Управляет обновлением, перемещением, удалением и дублированием узлов.
 */

import { useCallback } from 'react';
import type { Node } from '@shared/schema';
import type { BotDataWithSheets } from '@shared/schema';
import {
  logNodeUpdate,
  logNodeTypeChange,
  logNodeIdChange
} from '@/components/editor/properties';
import { migrateKeyboardLayout } from '@/components/editor/properties/utils';

/** Параметры для логирования действий */
interface ActionLogger {
  /** Функция логирования действия */
  onActionLog: (type: string, description: string) => void;
}

/** Результат работы хука обработчиков узлов */
interface UseNodeHandlersResult {
  /** Обработчик обновления узла с синхронизацией листов */
  handleNodeUpdateWithSheets: (nodeId: string, updates: any) => void;
  /** Полная замена node.data (для JSON-режима панели свойств) */
  handleNodeDataReplace: (nodeId: string, newData: Node['data']) => void;
  /** Обработчик смены типа узла с синхронизацией листов */
  handleNodeTypeChange: (nodeId: string, newType: any, newData: any) => void;
  /** Обработчик смены ID узла с синхронизацией листов */
  handleNodeIdChange: (oldId: string, newId: string) => void;
  /** Обработчик перемещения узла */
  handleNodeMove: (nodeId: string, position: { x: number; y: number }) => void;
  /** Обработчик начала перемещения узла (для сохранения в историю ДО изменений) */
  handleNodeMoveStart: (nodeId: string) => void;
  /** Обработчик окончания перемещения узла */
  handleNodeMoveEnd: (nodeId: string) => void;
  /** Отмена жеста без добавления команды в историю. */
  handleNodeMoveCancel: (nodeId: string) => void;
}

/** Параметры хука обработчиков узлов */
interface UseNodeHandlersOptions extends ActionLogger {
  /** Все узлы редактора */
  nodes: Node[];
  /** Функция обновления узла */
  updateNode: (nodeId: string, updates: Partial<Node>) => void;
  /** Функция обновления данных узла */
  updateNodeData: (nodeId: string, updates: any) => void;
  /** Функция сохранения в историю */
  saveToHistory: () => void;
  /** Отбрасывает снимок жеста, который не изменил узлы. */
  cancelHistorySnapshot?: () => void;
  /** Данные с листами */
  botDataWithSheets: BotDataWithSheets | null;
  /** Функция обновления данных листов */
  setBotDataWithSheets: (data: BotDataWithSheets) => void;
  /** Выбранный ID узла */
  selectedNodeId?: string | null;
  /** Функция установки выбранного узла */
  setSelectedNodeId?: (id: string) => void;
}

/**
 * Хук для обработки операций с узлами
 *
 * @param options - Параметры хука
 * @returns Обработчики узлов
 */
export function useNodeHandlers({
  nodes,
  updateNode,
  updateNodeData,
  onActionLog,
  saveToHistory,
  cancelHistorySnapshot,
  botDataWithSheets,
  setBotDataWithSheets,
  selectedNodeId,
  setSelectedNodeId
}: UseNodeHandlersOptions): UseNodeHandlersResult {
  const handleNodeUpdateWithSheets = useCallback((nodeId: string, updates: any) => {
    const node = nodes.find(n => n.id === nodeId);
    /** Удалённая карточка не должна создавать историю или менять данные другого листа. */
    if (!node) return;
    updates = { ...updates };

    // Миграция keyboardLayout если нужно
    if (updates.keyboardLayout || updates.buttons) {
      const currentLayout = updates.keyboardLayout || node?.data.keyboardLayout;
      const buttons = updates.buttons || node?.data.buttons || [];
      updates.keyboardLayout = migrateKeyboardLayout(buttons, currentLayout);
    }

    /** Сравнение после миграции отсекает повторные эффекты свойств до истории и синхронизации. */
    const updatedFields = Object.keys(updates).filter(key =>
      JSON.stringify((node.data as any)[key]) !== JSON.stringify(updates[key]));
    if (!updatedFields.length) return;
    // Логируем только если хотя бы одно поле реально изменилось
    if (node) {
      const changedFields = updatedFields.filter(key => {
        const oldVal = (node.data as any)[key];
        const newVal = updates[key];
        return JSON.stringify(oldVal) !== JSON.stringify(newVal);
      });
      if (changedFields.length > 0) {
        logNodeUpdate({ node, onActionLog, updatedFields: changedFields });
      }
    }

    saveToHistory();

    // Обновляем в старой системе
    updateNodeData(nodeId, updates);

    // Синхронизируем с новой системой листов
    if (botDataWithSheets && botDataWithSheets.activeSheetId) {
      const updatedSheets = botDataWithSheets.sheets.map(sheet => {
        if (sheet.id === botDataWithSheets.activeSheetId) {
          return {
            ...sheet,
            nodes: sheet.nodes.map(node =>
              node.id === nodeId
                ? { ...node, data: { ...node.data, ...updates } }
                : node
            )
          };
        }
        return sheet;
      });

      setBotDataWithSheets({
        ...botDataWithSheets,
        sheets: updatedSheets
      });
    }
  }, [updateNodeData, botDataWithSheets, setBotDataWithSheets, nodes, onActionLog, saveToHistory]);

  const handleNodeDataReplace = useCallback((nodeId: string, newData: Node['data']) => {
    const node = nodes.find(n => n.id === nodeId);
    /** Поздний эффект снятой панели свойств не является пользовательской командой. */
    if (!node) return;
    const data = { ...newData };

    if (data.keyboardLayout || data.buttons) {
      data.keyboardLayout = migrateKeyboardLayout(data.buttons || [], data.keyboardLayout);
    }
    /** Полная замена теми же данными не вытесняет реальную вставку из ближайшего undo. */
    if (Object.keys({ ...node.data, ...data }).every(key =>
      JSON.stringify((node.data as Record<string, unknown>)[key]) ===
      JSON.stringify((data as Record<string, unknown>)[key]))) return;

    if (node) {
      const changedFields = Object.keys({ ...node.data, ...data }).filter((key) => {
        const oldVal = (node.data as Record<string, unknown>)[key];
        const newVal = (data as Record<string, unknown>)[key];
        return JSON.stringify(oldVal) !== JSON.stringify(newVal);
      });
      if (changedFields.length > 0) {
        logNodeUpdate({ node, onActionLog, updatedFields: changedFields });
      }
    }

    saveToHistory();
    updateNode(nodeId, { data });

    if (botDataWithSheets?.activeSheetId) {
      const updatedSheets = botDataWithSheets.sheets.map((sheet) => {
        if (sheet.id === botDataWithSheets.activeSheetId) {
          return {
            ...sheet,
            nodes: sheet.nodes.map((n) =>
              n.id === nodeId ? { ...n, data } : n,
            ),
          };
        }
        return sheet;
      });

      setBotDataWithSheets({
        ...botDataWithSheets,
        sheets: updatedSheets,
      });
    }
  }, [updateNode, botDataWithSheets, setBotDataWithSheets, nodes, onActionLog, saveToHistory]);

  const handleNodeTypeChange = useCallback((nodeId: string, newType: any, newData: any) => {
    const node = nodes.find(n => n.id === nodeId);
    const oldType = node?.type;

    if (node && oldType) {
      logNodeTypeChange({ node, oldType, newType, onActionLog });
    }

    saveToHistory();

    // Обновляем в старой системе
    updateNode(nodeId, { type: newType, data: newData });

    // Синхронизируем с новой системой листов
    if (botDataWithSheets && botDataWithSheets.activeSheetId) {
      const updatedSheets = botDataWithSheets.sheets.map(sheet => {
        if (sheet.id === botDataWithSheets.activeSheetId) {
          return {
            ...sheet,
            nodes: sheet.nodes.map(node =>
              node.id === nodeId
                ? { ...node, type: newType, data: newData }
                : node
            )
          };
        }
        return sheet;
      });

      setBotDataWithSheets({
        ...botDataWithSheets,
        sheets: updatedSheets
      });
    }
  }, [updateNode, botDataWithSheets, setBotDataWithSheets, nodes, onActionLog, saveToHistory]);

  const handleNodeIdChange = useCallback((oldId: string, newId: string) => {
    const node = nodes.find(n => n.id === oldId);

    if (node) {
      logNodeIdChange({ node, oldId, newId, onActionLog });
    }

    saveToHistory();

    if (!botDataWithSheets || !botDataWithSheets.activeSheetId) return;

    const updatedSheets = botDataWithSheets.sheets.map(sheet => {
      if (sheet.id === botDataWithSheets.activeSheetId) {
        return {
          ...sheet,
          nodes: sheet.nodes.map(node =>
            node.id === oldId
              ? { ...node, id: newId }
              : node
          )
        };
      }
      return sheet;
    });

    setBotDataWithSheets({
      ...botDataWithSheets,
      sheets: updatedSheets
    });

    if (selectedNodeId === oldId && setSelectedNodeId) {
      setSelectedNodeId(newId);
    }
  }, [botDataWithSheets, setBotDataWithSheets, selectedNodeId, setSelectedNodeId, nodes, onActionLog, saveToHistory]);

  const handleNodeMove = useCallback((nodeId: string, position: { x: number; y: number }) => {
    // Обновляем в старой системе
    updateNode(nodeId, { position });

    // Синхронизируем позицию с новой системой листов
    if (botDataWithSheets && botDataWithSheets.activeSheetId) {
      const updatedSheets = botDataWithSheets.sheets.map(sheet => {
        if (sheet.id === botDataWithSheets.activeSheetId) {
          return {
            ...sheet,
            nodes: sheet.nodes.map(node =>
              node.id === nodeId
                ? { ...node, position }
                : node
            )
          };
        }
        return sheet;
      });

      setBotDataWithSheets({
        ...botDataWithSheets,
        sheets: updatedSheets
      });
    }
  }, [updateNode, botDataWithSheets, setBotDataWithSheets]);

  // Сохраняем состояние ДО начала перемещения
  const handleNodeMoveStart = useCallback((_nodeId: string) => {
    saveToHistory();
  }, [saveToHistory]);

  /** Отменённый жест не должен превращать последующий удалённый снимок в локальную команду. */
  const handleNodeMoveCancel = useCallback((_nodeId: string) => {
    cancelHistorySnapshot?.();
  }, [cancelHistorySnapshot]);

  const handleNodeMoveEnd = useCallback((nodeId: string) => {
    const node = nodes.find(n => n.id === nodeId);
    if (node && onActionLog) {
      onActionLog('move_end', `Перемещён узел "${node.type}" (${node.id})`);
    }
  }, [nodes, onActionLog]);

  return {
    handleNodeUpdateWithSheets,
    handleNodeDataReplace,
    handleNodeTypeChange,
    handleNodeIdChange,
    handleNodeMove,
    handleNodeMoveStart,
    handleNodeMoveCancel,
    handleNodeMoveEnd
  };
}
