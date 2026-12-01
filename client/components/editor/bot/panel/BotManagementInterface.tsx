/**
 * @fileoverview Интерфейс управления ботами
 *
 * Отображает список проектов с их ботами или холст активного проекта.
 * Bulk-кнопки текущего проекта — в TabHeader (BotControlPanelHeader).
 *
 * @module BotManagementInterface
 */

import { memo, useCallback, useContext, useMemo, useState } from 'react';
import { BotDemoAccountContext } from '../accounts/bot-demo-account-setting';
import { BotAccountsWorkspace } from '../accounts/BotAccountsWorkspace';
import { ProjectHeader } from '../project/ProjectHeader';
import { botStatusIndex, countIndexedOfflineBots } from '../project/bot-status-index';
import { EmptyBotsState } from './EmptyBotsState';
import { ProjectBotsList } from '../project/ProjectBotsList';
import { useBotControl } from '../bot-control-context';
import { BotsCanvasWorkspace } from '../canvas/BotsCanvasWorkspace';
import type { BotViewMode } from '../canvas/use-bot-view-mode';
import type { BotProject, BotToken } from '@shared/schema';

/** Свойства интерфейса управления ботами */
interface BotManagementInterfaceProps {
  /** Список проектов */
  projects: BotProject[];
  /** Токены по каждому проекту */
  allTokens: BotToken[][];
  /** ID активного проекта */
  currentProjectId?: number;
  /** Режим Список / Холст */
  viewMode?: BotViewMode;
}

/**
 * Интерфейс управления ботами
 * @param props - Свойства компонента
 * @returns JSX элемент
 */
function BotManagementInterfaceComponent({
  projects,
  allTokens,
  currentProjectId,
  viewMode = 'list',
}: BotManagementInterfaceProps) {
  const {
    setProjectForNewBot,
    setShowAddBot,
    allBotInfos,
    allBotStatuses,
    restartAllBotsMutation,
    startOfflineAllMutation,
  } = useBotControl();
  const [collapsedState, setCollapsedState] = useState<Record<number, boolean>>({});
  const accounts = useContext(BotDemoAccountContext);

  /** При просмотре проекта не подставляет чужие токены; без выбранного ID сохраняет общий обзор. */
  const scopedEntries = useMemo(() => projects
    .map((project, index) => ({ project, tokens: allTokens[index] || [], botInfo: allBotInfos[index] }))
    .filter(entry => currentProjectId == null || entry.project.id === currentProjectId),
  [projects, allTokens, allBotInfos, currentProjectId]);

  const statusesByToken = botStatusIndex(allBotStatuses);
  /** Групповые счётчики используют общий индекс, а не поиск всех статусов для каждого токена. */
  const offlineCounts = useMemo(() => new Map(scopedEntries.map(entry =>
    [entry.project.id, countIndexedOfflineBots(entry.tokens, statusesByToken)])), [scopedEntries, statusesByToken]);
  /** Повторный collapse того же значения сохраняет снимок состояния и черновики карточек. */
  const handleCollapseChange = useCallback((tokenId: number, collapsed: boolean) => {
    setCollapsedState(prev => prev[tokenId] === collapsed ? prev : { ...prev, [tokenId]: collapsed });
  }, []);
  /** Массовое действие обновляет только флаги, не пересоздавая обработчик для каждого проекта. */
  const setTokensCollapsed = useCallback((tokens: BotToken[], collapsed: boolean) => {
    setCollapsedState(prev => {
      if (tokens.every(token => prev[token.id] === collapsed)) return prev;
      const next = { ...prev };
      tokens.forEach(token => { next[token.id] = collapsed; });
      return next;
    });
  }, []);

  /** Неизвестный projectId оставляет пустую область вместо холста первого чужого проекта. */
  const activeEntry = scopedEntries[0];

  if (viewMode === 'canvas' && activeEntry) {
    return (
      <div className="flex h-full min-h-0 flex-col p-0 sm:p-0">
        <div className="min-h-0 flex-1">
          {accounts && accounts.projectId === activeEntry.project.id ? (
            <BotAccountsWorkspace model={accounts} renderCanvas={cards => (
              <BotsCanvasWorkspace project={activeEntry.project} tokens={activeEntry.tokens}
                accounts={cards} accountBots={accounts.bots} selectedAccountId={accounts.selectedAccount?.id}
                onSelectAccount={accounts.selectAccount} />
            )} />
          ) : <BotsCanvasWorkspace project={activeEntry.project} tokens={activeEntry.tokens} />}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6 sm:space-y-8">
      {scopedEntries.map(({ project, tokens: projectTokens, botInfo: projectBotInfo }) => {
        const isCurrent = project.id === currentProjectId;
        const defaultCollapsedFallback = projectTokens.length > 3;
        const allCollapsed = projectTokens.length > 0 && projectTokens.every((t) => {
          const val = collapsedState[t.id];
          return val === undefined ? defaultCollapsedFallback : val;
        });

        const offlineCount = offlineCounts.get(project.id) ?? 0;
        const startingThis =
          startOfflineAllMutation.isPending
          && startOfflineAllMutation.variables === project.id;

        return (
          <div key={project.id} className="space-y-4">
            {!isCurrent && (
              <ProjectHeader
                projectId={project.id}
                projectName={project.name}
                botsCount={projectTokens.length}
                allCollapsed={allCollapsed}
                onCollapseAll={() => setTokensCollapsed(projectTokens, true)}
                onExpandAll={() => setTokensCollapsed(projectTokens, false)}
                onRestartAll={() => restartAllBotsMutation.mutate(project.id)}
                isRestartingAll={restartAllBotsMutation.isPending}
                offlineCount={offlineCount}
                onStartOfflineAll={() => startOfflineAllMutation.mutate(project.id)}
                isStartingOffline={startingThis}
                showBulkActions
              />
            )}
            {isCurrent && projectTokens.length > 1 && (
              <ProjectHeader
                projectId={project.id}
                projectName={project.name}
                botsCount={projectTokens.length}
                allCollapsed={allCollapsed}
                onCollapseAll={() => setTokensCollapsed(projectTokens, true)}
                onExpandAll={() => setTokensCollapsed(projectTokens, false)}
                showBulkActions={false}
                hideTitle
              />
            )}
            {projectTokens.length === 0 ? (
              <EmptyBotsState
                onAddBot={() => {
                  setProjectForNewBot(project.id);
                  setShowAddBot(true);
                }}
              />
            ) : (
              <ProjectBotsList
                project={project}
                projectTokens={projectTokens}
                projectBotInfo={projectBotInfo}
                collapsedState={collapsedState}
                onCollapseChange={handleCollapseChange}
              />
            )}
          </div>
        );
      })}
    </div>
  );
}

/** Не повторяет список из-за прежних входных данных родительской панели. */
export const BotManagementInterface = memo(BotManagementInterfaceComponent);
