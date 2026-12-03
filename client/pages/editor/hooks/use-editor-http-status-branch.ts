/** @fileoverview Единая команда создания условия по коду HTTP-ответа на активном листе редактора. */
import { useCallback, useLayoutEffect, useReducer, useRef } from 'react';
import type { BotDataWithSheets, Node } from '@shared/schema';
import { planHttpStatusBranch } from '@/components/editor/api-collections/http-status-branch';
import type { CullNodeSize } from '@/components/editor/canvas/canvas/cull-canvas-nodes';

/** Состояние листа и команды редактора, необходимые для одного изменения графа. */
interface Options {
  /** Актуальные ноды активного листа. */
  nodes: Node[];
  /** Все листы для поиска занятых переменных и переходов на другие листы. */
  project: BotDataWithSheets | null;
  /** Измеренные размеры карточек текущего листа для размещения условия. */
  sizes?: ReadonlyMap<string, CullNodeSize>;
  /** Идентификаторы текущих проекта и листа. */
  scope: string;
  /** Запоминает граф до создания связи и условия. */
  saveToHistory: () => void;
  /** Применяет изменения к текущему графу одним обновлением. */
  updateNodes: (change: (previous: Node[]) => Node[]) => void;
  /** Записывает команду в журнал и отмечает проект для сохранения. */
  log: (type: 'add', description: string) => void;
  /** Выбирает условие и показывает его на активном холсте. */
  focus: (id: string) => void;
  /** Открывает ранее подключённое условие на другом листе. */
  navigate: (id: string) => void;
}

/** Нажатие из панели свойств до применения очереди последних изменений полей. */
interface BranchRequest {
  /** Исходная HTTP-нода. */
  sourceId: string;
  /** Область графа на момент нажатия. */
  scope: string;
  /** Коды, объявленные для показанной в панели операции. */
  statuses: readonly string[];
}

/**
 * Вставляет условие одним действием истории либо открывает уже подключённое.
 * @param options - Граф, история и навигация открытого редактора.
 * @returns Обработчик действия в панели свойств HTTP-ноды.
 */
export function useEditorHttpStatusBranch({ nodes, project, sizes, scope, saveToHistory, updateNodes, log, focus, navigate }: Options) {
  const pending = useRef<BranchRequest | null>(null);
  const [revision, schedule] = useReducer((current: number) => current + 1, 0);

  /** Обрабатываем клик после фиксации ввода в панели, до отрисовки следующего кадра. */
  useLayoutEffect(() => {
    const request = pending.current;
    pending.current = null;
    if (!request || request.scope !== scope) return;
    const source = nodes.find(node => node.id === request.sourceId);
    if (!source) return;
    const otherNodes = project?.sheets.filter(sheet => sheet.id !== project.activeSheetId).flatMap(sheet => sheet.nodes) ?? [];
    const plan = planHttpStatusBranch(source, nodes, request.statuses, [...nodes, ...otherNodes], sizes);
    if (!plan) return;
    if (plan.created) {
      saveToHistory();
      updateNodes(previous => [...previous.map(node => node.id === source.id
        ? { ...node, data: { ...node.data, ...plan.sourcePatch } } : node), plan.condition]);
      log('add', 'Добавлено условие по HTTP-коду ответа');
    }
    if (plan.created || nodes.some(node => node.id === plan.condition.id)) focus(plan.condition.id);
    else navigate(plan.condition.id);
  }, [revision, scope, nodes, project, sizes, saveToHistory, updateNodes, log, focus, navigate]);

  return useCallback((source: Node, statuses: readonly string[]) => {
    pending.current = { sourceId: source.id, scope, statuses };
    schedule();
  }, [scope]);
}
