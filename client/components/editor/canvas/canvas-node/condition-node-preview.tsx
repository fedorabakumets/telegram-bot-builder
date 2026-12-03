/**
 * @fileoverview Превью узла условия на холсте редактора
 *
 * Отображает переменную и список веток с выходными портами.
 * Каждая ветка имеет собственный порт выхода (output port).
 * Ветка "Иначе" выделена отдельным цветом.
 *
 * @module components/editor/canvas/canvas-node/condition-node-preview
 */

import type { PortStartHandler } from './port-start-event';
import { useMemo } from 'react';
import { Node } from '@/types/bot';
import type { OperationTemplate } from '@shared/api-collections/types';
import { OutputPort } from './output-port';
import type { ConditionBranch } from '@shared/types/condition-node';
import { ConditionBranchLabel } from './condition-branch-label';
import { findHttpStatusGuideSource } from '../../api-collections/http-status-branch-guide';
import { useOperationGuide } from '../../api-collections/use-operation-guide';

/**
 * Пропсы компонента ConditionNodePreview
 */
interface ConditionNodePreviewProps {
  /** Узел типа condition */
  node: Node;
  /** Ноды доступных листов для поиска входящего перехода HTTP-запроса. */
  allNodes?: readonly Node[];
  /** Проект, в котором можно прочитать описание ответов привязанной операции. */
  projectId?: number;
  /** Обработчик начала перетаскивания от порта */
  onPortMouseDown?: PortStartHandler;
  /** Узел является источником активного drag-соединения */
  isConnectionSource?: boolean;
  /** Колбэк при монтировании порта ветки */
  onButtonPortMount?: (buttonId: string, offset: { x: number; y: number }) => void;
}

/**
 * Превью узла условия на холсте.
 *
 * Показывает заголовок с иконкой, переменную и список веток.
 * Каждая ветка имеет выходной порт справа.
 *
 * @param props - Пропсы компонента
 * @returns JSX-элемент превью узла условия
 */
export function ConditionNodePreview(props: ConditionNodePreviewProps) {
  const { projectId, node, allNodes } = props;
  const source = projectId && allNodes ? findHttpStatusGuideSource(node, allNodes) : undefined;
  return source && projectId ? <GuidedCondition {...props} source={source} projectId={projectId} /> : <ConditionRows {...props} />;
}

/**
 * Читает общий кэш операции только для условия с однозначным HTTP-источником.
 * @param props - Входящий запрос коллекции и нода условия.
 * @returns Карточка с доступными описаниями ответов.
 */
function GuidedCondition({ source, ...props }: ConditionNodePreviewProps & {
  /** Найденная привязка HTTP-ноды к операции коллекции. */
  source: NonNullable<Node['data']['httpCollectionOperation']>;
}) {
  const { guide } = useOperationGuide(props.projectId, source);
  return <ConditionRows {...props} guide={guide} />;
}

/**
 * Рисует ветки и сохраняет положение их выходных портов при появлении или изменении пояснений.
 * @param props - Нода с ветками, обработчики холста и актуальная справка.
 * @returns Карточка условия на рабочем листе.
 */
function ConditionRows({
  node,
  onPortMouseDown,
  isConnectionSource,
  onButtonPortMount,
  guide,
}: ConditionNodePreviewProps & {
  /** Документированная операция для кодов ответа, если она доступна. */
  guide?: OperationTemplate | null;
}) {
  const data = node.data;
  const variable: string = data?.variable || '';
  const branches: ConditionBranch[] = data?.branches || [];
  const layout = useMemo(() => ({ branches, variable, guide }), [branches, variable, guide]);

  return (
    <div className="space-y-2">
      {/* Заголовок */}
      <div className="flex items-center gap-2 mb-3">
        <div className="w-8 h-8 rounded-lg bg-violet-100 dark:bg-violet-900/40 flex items-center justify-center">
          <i className="fas fa-code-branch text-violet-600 dark:text-violet-400 text-sm" />
        </div>
        <span className="font-semibold text-gray-800 dark:text-gray-200 text-sm">Условие</span>
      </div>

      {/* Переменная — только если задана */}
      {variable && (
        <div className="text-xs text-gray-500 dark:text-gray-400 font-mono bg-gray-100 dark:bg-slate-800 rounded px-2 py-1">
          {variable}
        </div>
      )}

      {/* Ветки */}
      <div className="space-y-1 mt-2">
        {branches.map((branch) => {
          const isElse = branch.operator === 'else';
          return (
            <div
              key={branch.id}
              data-condition-branch={branch.id}
              className={`relative flex items-center justify-between rounded-lg px-2 py-1.5 text-xs ${
                isElse
                  ? 'bg-gray-100 dark:bg-slate-700/60 text-gray-500 dark:text-gray-400'
                  : 'bg-violet-50 dark:bg-violet-900/20 text-violet-700 dark:text-violet-300'
              }`}
              style={{ overflow: 'visible' }}
            >
              <ConditionBranchLabel branch={branch} variable={variable} guide={guide} />
              {/* Выходной порт ветки */}
              <div className="absolute" style={{ right: -8, top: '50%', transform: 'translateY(-50%)' }}>
                <OutputPort
                  portType="button-goto"
                  buttonId={branch.id}
                  onPortMouseDown={onPortMouseDown}
                  isActive={isConnectionSource}
                  onMount={onButtonPortMount}
                  layoutKey={layout}
                />
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
