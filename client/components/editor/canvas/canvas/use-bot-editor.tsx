/**
 * @fileoverview Хук управления узлами редактора бота и миграциями при загрузке.
 */

import { useState, useCallback, useLayoutEffect } from 'react';
import { useNodeHistory } from './use-node-history';
import { clearDeletedHttpTargets } from '@shared/sheets/node-references';
import { updateNodeReferencesInData } from '@/utils/sheets/sheet-node-references';
import { Node, Button, BotData } from '@shared/schema';
import { applyTemplateLayout } from '@/utils/hierarchical-layout';
import { generateNewId } from './utils/extract-base-id';
import { migrateSynonymsToTextTriggers } from './utils/migrate-synonyms';
import { migrateCommandsToCommandTriggers } from './utils/migrate-command-triggers';
import { migrateLegacyNodeTypes } from './utils/migrate-legacy-node-types';
import { migrateConditionalMessagesToConditionNodes } from './utils/migrate-conditional-messages';
import { migrateLegacyMessageInputToLinkedInputs } from './utils/migrate-message-input';
import { migrateMessageKeyboardsToNodes } from './utils/migrate-message-keyboards';
import { migrateForwardMessageSourceLinks } from './utils/migrate-forward-message-source-links';
import { migrateInputNodeTarget } from './utils/migrate-input-node-target';
import { migrateAnimationNodesToMedia } from './utils/migrate-animation-to-media';
import { needsMessageDefaults, stripMessageJunkFields } from '@/utils/sheets/needs-message-defaults';
import { stripLegacyMediaFromNodes } from './utils/strip-legacy-media-permission';

/**
 * Хук для управления редактором бота
 * 
 * Предоставляет полный набор функций для работы с узлами и соединениями бота,
 * включая создание, редактирование, удаление, копирование и управление историей изменений.
 * 
 * @param initialData - Начальные данные бота (узлы и соединения)
 * @param historyScope - Область проекта и листа для изоляции отмены.
 * @returns Объект с состоянием и методами для управления редактором
 */
export function useBotEditor(initialData?: BotData, historyScope?: string) {
  /** Массив всех узлов в редакторе */
  const [nodes, setNodes] = useState<Node[]>(initialData?.nodes || []);
  /** ID выбранного в данный момент узла */
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  /** Совпадающий ID в другом проекте или листе не наследует прежнее одиночное выделение. */
  useLayoutEffect(() => { setSelectedNodeId(null); }, [historyScope]);

  /** Флаг, указывающий на то, что узел в данный момент перетаскивается */
  const [isNodeBeingDragged, setIsNodeBeingDragged] = useState(false);

  /** Устанавливает снимок истории без переноса выделения между состояниями. */
  const restoreHistoryNodes = useCallback((restored: Node[]) => {
    setSelectedNodeId(null);
    setNodes(restored);
  }, []);
  const { saveToHistory, cancelHistorySnapshot, undo, redo, undoSteps, canUndo, canRedo } = useNodeHistory(nodes, restoreHistoryNodes, historyScope);
  /** Объект выбранного узла или null, если ничего не выбрано. */
  const selectedNode = nodes.find(node => node.id === selectedNodeId) || null;
  /**
   * Добавляет новый узел в редактор
   * @param node - Узел для добавления
   * @param place - Поиск свободной позиции среди узлов актуальной очереди листа.
   */
  const addNode = useCallback((node: Node, place?: (existing: Node[]) => Node['position']) => {
    setNodes(prev => {
      /** Повторный вызов для той же ветки не дублирует уже размещённое сообщение. */
      if (!node?.type || prev.some(existing => existing.id === node.id)) return prev;

      const normalizedData = { ...node.data };
      // Триггеры, management-ноды, condition и comment не нуждаются в служебных полях сообщения
      const skipDefaultFields = !needsMessageDefaults(node.type);
      const defaultFields = {
        messageText: '',
        oneTimeKeyboard: false,
        resizeKeyboard: true,
        markdown: false,
        isPrivateOnly: false,
        adminOnly: false,
        requiresAuth: false,
        showInMenu: true
      };

      if (!skipDefaultFields) {
        for (const [key, value] of Object.entries(defaultFields)) {
          if ((normalizedData as any)[key] === undefined) {
            (normalizedData as any)[key] = value;
          }
        }
      }

      const normalizedNode = stripLegacyMediaFromNodes([{
        ...node,
        position: place ? place(prev) : node.position,
        data: normalizedData
      } as Node])[0];

      const migratedWithSynonyms = migrateSynonymsToTextTriggers([normalizedNode], prev);
      const migratedNodes = migrateCommandsToCommandTriggers(migratedWithSynonyms, prev);
      return [...prev, ...migratedNodes];
    });
  }, []);

  /**
   * Обновляет существующий узел
   * @param nodeId - ID узла для обновления
   * @param updates - Частичные данные для обновления
   */
  const updateNode = useCallback((nodeId: string, updates: Partial<Node>) => {
    setNodes(prev => prev.map(node =>
      node.id === nodeId ? { ...node, ...updates } : node
    ));
  }, []);

  /**
   * Удаляет узел и все связанные с ним соединения
   * @param nodeId - ID узла для удаления
   */
  const deleteNode = useCallback((nodeId: string) => {
    const deleted = new Set([nodeId]);
    setNodes(prev => prev.filter(node => node.id !== nodeId).map(node => clearDeletedHttpTargets(node, deleted)));
    if (selectedNodeId === nodeId) {
      setSelectedNodeId(null);
    }
  }, [selectedNodeId]);

  /**
   * Обновляет данные узла
   * @param nodeId - ID узла
   * @param data - Частичные данные узла для обновления
   */
  const updateNodeData = useCallback((nodeId: string, data: Partial<Node['data']>) => {
    setNodes(prev => prev.map(node =>
      node.id === nodeId
        ? { ...node, data: { ...node.data, ...data } }
        : node
    ));
  }, []);

  /**
   * Добавляет кнопку к узлу
   * @param nodeId - ID узла
   * @param button - Кнопка для добавления
   */
  const addButton = useCallback((nodeId: string, button: Button) => {
    setNodes(prev => prev.map(node =>
      node.id === nodeId
        ? {
          ...node,
          data: {
            ...node.data,
            buttons: [...(node.data.buttons || []), button]
          }
        }
        : node
    ));
  }, []);

  /**
   * Обновляет существующую кнопку узла
   * @param nodeId - ID узла
   * @param buttonId - ID кнопки
   * @param updates - Частичные данные кнопки для обновления
   */
  const updateButton = useCallback((nodeId: string, buttonId: string, updates: Partial<Button>) => {
    setNodes(prev => prev.map(node =>
      node.id === nodeId
        ? {
          ...node,
          data: {
            ...node.data,
            buttons: (node.data.buttons || []).map(btn =>
              btn.id === buttonId ? { ...btn, ...updates } : btn
            )
          }
        }
        : node
    ));
  }, []);

  /**
   * Удаляет кнопку из узла
   * @param nodeId - ID узла
   * @param buttonId - ID кнопки для удаления
   */
  const deleteButton = useCallback((nodeId: string, buttonId: string) => {
    setNodes(prev => prev.map(node =>
      node.id === nodeId
        ? {
          ...node,
          data: {
            ...node.data,
            buttons: (node.data.buttons || []).filter(btn => btn.id !== buttonId)
          }
        }
        : node
    ));
  }, []);

  /**
   * Обновляет весь массив узлов
   * @param newNodes - Новый массив или преобразование последнего состояния для последовательных групповых команд.
   */
  const updateNodes = useCallback((newNodes: Node[] | ((previous: Node[]) => Node[])) => {
    setNodes(newNodes);
  }, []);

  /**
   * Нормализует данные узла, применяя значения по умолчанию
   * Клиентская версия серверной нормализации данных
   * @param node - Узел для нормализации
   * @returns Нормализованный узел
   */
  const normalizeNodeData = useCallback((node: Node): Node => {
    if (!node || !node.type) return node;

    const normalizedData = { ...node.data };

    // Триггеры, management-ноды, condition и comment не нуждаются в служебных
    // полях сообщения — вычищаем мусор, накопившийся в старых проектах
    if (!needsMessageDefaults(node.type)) {
      return stripMessageJunkFields(node);
    }

    // Дефолтные поля для всех узлов
    const defaultFields = {
      messageText: '',
      oneTimeKeyboard: false,
      resizeKeyboard: true,
      markdown: false,
      isPrivateOnly: false,
      adminOnly: false,
      requiresAuth: false,
      showInMenu: true
    };

    // Применяем дефолтные поля
    for (const [key, value] of Object.entries(defaultFields)) {
      if ((normalizedData as any)[key] === undefined) {
        (normalizedData as any)[key] = value;
      }
    }

    return {
      ...node,
      data: normalizedData
    };
  }, []);

  /**
   * Устанавливает данные бота (узлы и соединения) с возможностью применения шаблона компоновки
   * @param botData - Данные бота для установки
   * @param templateName - Название шаблона компоновки (опционально)
   * @param nodeSizes - Карта размеров узлов (опционально)
   * @param skipLayout - Флаг для отключения автоматической компоновки (опционально)
   * @param preserveSelection - Не сбрасывать выделение (для remote sync)
   */
  const setBotData = useCallback((
    botData: BotData & {
      /** Соседние листы участвуют в проверке ссылок без добавления на холст. */
      otherNodes?: Node[];
    },
    templateName?: string,
    nodeSizes?: Map<string, { width: number; height: number }>,
    skipLayout?: boolean,
    preserveSelection?: boolean,
  ) => {
    // Устанавливаем данные бота

    // Нормализуем узлы перед применением компоновки
    const normalizedNodes = (botData.nodes || []).map(normalizeNodeData);

    // Миграция устаревших синонимов в узлы text_trigger
    const migratedNodes = migrateSynonymsToTextTriggers(normalizedNodes, botData.otherNodes);

    // Миграция узлов start/command в command_trigger узлы
    const migratedWithCommands = migrateCommandsToCommandTriggers(migratedNodes, botData.otherNodes);

    // Преобразуем устаревшие типы start/command → message
    const migratedWithTypes = migrateLegacyNodeTypes(migratedWithCommands);

    // Старый узел animation становится медиафайлом: animationUrl → attachedMedia
    const migratedWithAnimation = migrateAnimationNodesToMedia(migratedWithTypes);

    // Превращаем legacy autoTransition message/media -> forward_message в source-link
    const migratedWithForwardSourceLinks = migrateForwardMessageSourceLinks(migratedWithAnimation);

    // Миграция узлов с условными сообщениями в узлы condition
    const migratedWithConditions = migrateConditionalMessagesToConditionNodes(migratedWithForwardSourceLinks, botData.otherNodes);

    // Переносим legacy-кнопки message в отдельные keyboard-узлы новой canvas-модели
    const migratedWithKeyboardNodes = migrateMessageKeyboardsToNodes(migratedWithConditions, botData.otherNodes);

    // Применяем иерархическую компоновку только если не отключена
    const migratedWithLinkedInputs = migrateLegacyMessageInputToLinkedInputs(migratedWithKeyboardNodes, botData.otherNodes);

    // Миграция autoTransitionTo → inputTargetNodeId для input-узлов
    const migratedWithInputTargets = migrateInputNodeTarget(migratedWithLinkedInputs);

    const laidOutNodes = skipLayout
      ? migratedWithInputTargets
      : applyTemplateLayout(migratedWithInputTargets, [], templateName, nodeSizes);
    const finalNodes = stripLegacyMediaFromNodes(laidOutNodes);

    setNodes(finalNodes);
    if (!preserveSelection) {
      setSelectedNodeId(null); // Сбрасываем выбранный узел
    }

    // Возвращаем итоговый массив мигрированных узлов для предотвращения дублирования
    return finalNodes;
  }, [normalizeNodeData]);

  /**
   * Создает копию узла с новым ID
   * @param nodeId - ID узла для дублирования
   * @param targetPosition - Целевая позиция (если не передана — на месте оригинала)
   */
  const duplicateNode = useCallback((nodeId: string, targetPosition?: { x: number; y: number }) => {
    const nodeToDuplicate = nodes.find(node => node.id === nodeId);
    if (!nodeToDuplicate) return;
    /** Дублирование является одной отменяемой командой. */
    saveToHistory();

    /** Самоссылки одиночной копии остаются внутри копии, внешние переходы сохраняются. */
    const newId = generateNewId(nodeId, 'copy');
    const duplicatedNode: Node = {
      ...JSON.parse(JSON.stringify(nodeToDuplicate)),
      id: newId,
      data: updateNodeReferencesInData(nodeToDuplicate.data, new Map([[nodeId, newId]])),
      position: targetPosition ?? {
        x: nodeToDuplicate.position.x,
        y: nodeToDuplicate.position.y
      }
    };

    setNodes(prev => [...prev, duplicatedNode]);
    setSelectedNodeId(duplicatedNode.id);
  }, [nodes]);

  /**
   * Создает копии нескольких узлов со всеми связями между ними
   * @param nodeIds - Массив ID узлов для дублирования
   */
  const duplicateNodes = useCallback((nodeIds: string[]) => {
    const nodesToDuplicate = nodes.filter(node => nodeIds.includes(node.id));
    if (nodesToDuplicate.length === 0) return;
    /** Общий снимок сохраняет группу одним шагом отмены. */
    saveToHistory();

    const idMapping: { [oldId: string]: string } = {};
    const duplicatedNodes: Node[] = [];

    // Создаем копии узлов с новыми ID
    nodesToDuplicate.forEach(node => {
      const newId = generateNewId(node.id, 'copy');
      idMapping[node.id] = newId;

      const duplicatedNode: Node = {
        ...JSON.parse(JSON.stringify(node)), // Глубокое копирование
        id: newId,
        position: {
          x: node.position.x,
          y: node.position.y
        }
      };

      duplicatedNodes.push(duplicatedNode);
    });

    /** Перенаправляем внутренние связи группы на копии после создания всех идентификаторов. */
    const duplicatedWithLinks = duplicatedNodes.map(node => ({ ...node,
      data: updateNodeReferencesInData(node.data, new Map(Object.entries(idMapping))),
    }));
    setNodes(prev => [...prev, ...duplicatedWithLinks]);

    // Выбираем первый скопированный узел
    if (duplicatedNodes.length > 0) {
      setSelectedNodeId(duplicatedNodes[0].id);
    }
  }, [nodes]);

  /**
   * Возвращает текущие данные бота (узлы)
   * @returns Объект с текущими узлами
   */
  const getBotData = useCallback((): BotData => ({
    nodes,
  }), [nodes]);

  /**
   * Копирует выбранные узлы в буфер обмена для межпроектного использования
   * @param nodeIds - Массив ID узлов для копирования
   * @returns Объект с скопированными данными
   */
  const copyToClipboard = useCallback((nodeIds: string[]) => {
    const nodesToCopy = nodes.filter(node => nodeIds.includes(node.id));

    const clipboardData = {
      nodes: nodesToCopy,
      timestamp: Date.now(),
      projectType: 'telegram-bot'
    };

    // Сохраняем в localStorage для межпроектного буфера обмена
    localStorage.setItem('bot-clipboard', JSON.stringify(clipboardData));

    return clipboardData;
  }, [nodes]);

  /**
   * Вставляет элементы из буфера обмена в заданную позицию
   * @param targetX - Целевая позиция X на холсте (по умолчанию 100)
   * @param targetY - Целевая позиция Y на холсте (по умолчанию 100)
   * @returns true если вставка прошла успешно, false в противном случае
   */
  const pasteFromClipboard = useCallback((targetX: number = 100, targetY: number = 100,
    onInserted?: (ids: string[]) => void) => {
    try {
      const clipboardDataStr = localStorage.getItem('bot-clipboard');
      if (!clipboardDataStr) return false;

      const clipboardData = JSON.parse(clipboardDataStr);

      // Проверяем что данные корректны и не слишком старые (24 часа)
      if (!clipboardData.nodes || !Array.isArray(clipboardData.nodes) || !clipboardData.nodes.length ||
        !clipboardData.timestamp || Date.now() - clipboardData.timestamp > 24 * 60 * 60 * 1000) {
        return false;
      }

      const idMapping: { [oldId: string]: string } = {};
      const pastedNodes: Node[] = [];

      // Находим bounding box оригинальных узлов
      const minX = Math.min(...clipboardData.nodes.map((n: Node) => n.position.x));
      const minY = Math.min(...clipboardData.nodes.map((n: Node) => n.position.y));

      // Вычисляем центр bounding box для центрирования в точке клика
      const maxX = Math.max(...clipboardData.nodes.map((n: Node) => n.position.x));
      const maxY = Math.max(...clipboardData.nodes.map((n: Node) => n.position.y));
      const centerX = (minX + maxX) / 2;
      const centerY = (minY + maxY) / 2;

      // Создаем новые ID для всех узлов
      clipboardData.nodes.forEach((node: Node) => {
        const newId = generateNewId(node.id, 'paste');
        idMapping[node.id] = newId;

        // Вычисляем смещение узла относительно центра
        const offsetX = node.position.x - centerX;
        const offsetY = node.position.y - centerY;

        const pastedNode: Node = {
          ...JSON.parse(JSON.stringify(node)),
          id: newId,
          position: {
            x: targetX + offsetX,
            y: targetY + offsetY
          }
        };

        pastedNodes.push(pastedNode);
      });

      /** Вставленная группа сохраняет внутренние связи независимо от исходного проекта. */
      const pastedWithLinks = pastedNodes.map(node => ({ ...node,
        data: updateNodeReferencesInData(node.data, new Map(Object.entries(idMapping))),
      }));
      /** Клавиатурная вставка вызывает хук напрямую и должна сама сохранять историю. */
      saveToHistory();
      setNodes(prev => [...prev, ...pastedWithLinks]);

      // Выбираем первый вставленный узел
      if (pastedNodes.length > 0) {
        setSelectedNodeId(pastedNodes[0].id);
      }
      /** Передаём точные идентификаторы одной транзакции, не вычисляя разность с удалёнными добавлениями. */
      onInserted?.(pastedNodes.map(node => node.id));

      return true;
    } catch (error) {
      console.error('Ошибка при вставке из буфера обмена:', error);
      return false;
    }
  }, [saveToHistory]);

  /**
   * Проверяет наличие валидных данных в буфере обмена
   * @returns true если в буфере есть валидные данные, false в противном случае
   */
  const hasClipboardData = useCallback(() => {
    try {
      const clipboardDataStr = localStorage.getItem('bot-clipboard');
      if (!clipboardDataStr) return false;

      const clipboardData = JSON.parse(clipboardDataStr);
      return !!(clipboardData.nodes && Array.isArray(clipboardData.nodes) &&
        clipboardData.nodes.length > 0 && clipboardData.timestamp &&
        Date.now() - clipboardData.timestamp <= 24 * 60 * 60 * 1000);
    } catch {
      return false;
    }
  }, []);

  return {
    nodes,
    selectedNode,
    selectedNodeId,
    setSelectedNodeId,
    addNode,
    updateNode,
    deleteNode,
    duplicateNode,
    duplicateNodes,
    updateNodeData,
    addButton,
    updateButton,
    deleteButton,
    updateNodes,
    setBotData,
    getBotData,
    undo,
    redo,
    canUndo,
    canRedo,
    copyToClipboard,
    pasteFromClipboard,
    hasClipboardData,
    isNodeBeingDragged,
    setIsNodeBeingDragged,
    saveToHistory,
    cancelHistorySnapshot,
    undoSteps,
  };
}
