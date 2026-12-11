/** @fileoverview Справка исходной операции OpenAPI для веток условия в открытом проекте. */
import type { ComponentProps } from 'react';
import type { Node } from '@shared/schema';
import { findHttpStatusGuideSource } from '../../../api-collections/http-status-branch-guide';
import { useOperationGuide } from '../../../api-collections/use-operation-guide';
import { ConditionNodeConfiguration } from './ConditionNodeConfiguration';

type Props = ComponentProps<typeof ConditionNodeConfiguration> & {
  /** Проект, в котором открыта панель. */
  projectId: number;
  /** Актуальные узлы со всех листов для поиска входящего перехода из HTTP-запроса. */
  projectNodes: readonly Node[];
};

/**
 * Читает справку один раз для всего условия при наличии связанной операции.
 * @param props - Условие, его окружение и обработчик изменения.
 * @returns Редактируемая панель со справкой для подходящих веток.
 */
export function ProjectConditionConfiguration({ projectId, projectNodes, ...props }: Props) {
  const source = findHttpStatusGuideSource(props.selectedNode, projectNodes);
  const { guide } = useOperationGuide(projectId, source);
  return <ConditionNodeConfiguration {...props} responseGuide={guide} />;
}
