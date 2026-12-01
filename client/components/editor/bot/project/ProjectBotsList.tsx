/**
 * @fileoverview Список ботов проекта
 *
 * Отображает карточки всех ботов в проекте.
 * Если токенов больше 3 — карточки свёрнуты по умолчанию.
 * Принимает внешнее состояние сворачивания для синхронизации с родителем.
 *
 * @module ProjectBotsList
 */

import { BotCard } from '../card/BotCard';
import { BotCardAnchor, isBotCardTarget } from './BotCardAnchor';
import { useBotControl } from '../bot-control-context';
import type { BotProject, BotToken } from '@shared/schema';
import type { BotInfo } from '../bot-types';
import { memo, useCallback, type ComponentProps } from 'react';
import { botStatusIndex } from './bot-status-index';

/** Свойства списка ботов проекта */
interface ProjectBotsListProps {
  /** Проект */
  project: BotProject;
  /** Токены проекта */
  projectTokens: BotToken[];
  /** Информация о боте из Telegram API */
  projectBotInfo: BotInfo | undefined;
  /** Внешнее состояние сворачивания по tokenId */
  collapsedState?: Record<number, boolean>;
  /** Колбэк при изменении состояния сворачивания конкретного токена */
  onCollapseChange?: (tokenId: number, collapsed: boolean) => void;
}

/**
 * Список ботов проекта
 * @param props - Свойства компонента
 * @returns JSX элемент
 */
function ProjectBotsListComponent({
  project, projectTokens, projectBotInfo, collapsedState, onCollapseChange,
}: ProjectBotsListProps) {
  const { allBotStatuses } = useBotControl();
  const statusesByToken = botStatusIndex(allBotStatuses);

  /** По умолчанию сворачиваем если ботов больше 3 */
  const defaultCollapsedFallback = projectTokens.length > 3;

  return (
    <div className="grid gap-4">
      {projectTokens.map((token) => {
        const tokenStatus = statusesByToken.get(token.id);
        const isThisTokenRunning = tokenStatus?.status === 'running';

        /** Определяем defaultCollapsed: из внешнего состояния или по умолчанию */
        const defaultCollapsed = collapsedState
          ? (collapsedState[token.id] ?? defaultCollapsedFallback)
          : defaultCollapsedFallback;

        return (
          <BotListRow key={token.id}
            token={token}
            project={project}
            projectBotInfo={projectBotInfo}
            isThisTokenRunning={isThisTokenRunning}
            defaultCollapsed={isBotCardTarget(project.id, token.id) ? false : defaultCollapsed}
            onCollapseChange={onCollapseChange}
          />
        );
      })}
    </div>
  );
}

/** Свойства строки сохраняют идентичность карточки и общий обработчик сворачивания. */
interface BotListRowProps extends Omit<ComponentProps<typeof BotCard>, 'onCollapseChange'> {
  /** Обновляет только флаг конкретного токена. */
  onCollapseChange?: (tokenId: number, collapsed: boolean) => void;
}
/**
 * Привязывает ID один раз, чтобы изменение соседней карточки не создавало новый callback всем ботам.
 * @param props - Неизменные данные одного бота и состояние его сворачивания.
 * @returns Карточка с прежним якорем навигации и сохранённым React-состоянием.
 */
function BotListRowComponent({ onCollapseChange, ...props }: BotListRowProps) {
  const tokenId = props.token.id;
  const handleCollapse = useCallback((collapsed: boolean) => onCollapseChange?.(tokenId, collapsed), [tokenId, onCollapseChange]);
  return <BotCardAnchor projectId={props.project.id} tokenId={tokenId}>
    <BotCard {...props} onCollapseChange={handleCollapse} />
  </BotCardAnchor>;
}
/** Новое состояние соседнего бота не рендерит прежнюю строку повторно. */
const BotListRow = memo(BotListRowComponent);
/** Изменение родительской формы не повторяет отображение неизменного списка проекта. */
export const ProjectBotsList = memo(ProjectBotsListComponent);
