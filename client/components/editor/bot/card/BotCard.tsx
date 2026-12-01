/**
 * @fileoverview Карточка бота
 *
 * Объединяет все части карточки бота:
 * - Заголовок с аватаркой, именем и кнопкой сворачивания
 * - Визуальный разделитель
 * - Информация о боте (токен, даты)
 * - Сетка настроек
 *
 * Поддерживает сворачивание через проп defaultCollapsed и колбэк onCollapseChange.
 *
 * @module BotCard
 */

import { useState, useEffect } from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { Separator } from '@/components/ui/separator';
import { BotCardHeader } from './BotCardHeader';
import { BotCardInfo } from './BotCardInfo';
import { BotSettingsGrid } from './BotSettingsGrid';
import { BotExecutionTimer } from './BotExecutionTimer';
import { BotCardViewToggle, type BotCardViewMode } from './BotCardViewToggle';
import { BotEnvPanel } from './BotEnvPanel';
import { BotEnvStagingBar } from './BotEnvStagingBar';
import { useEnvPendingChanges } from './use-env-pending-changes';
import { useBotControl } from '../bot-control-context';
import { useBotElapsedSeconds } from '../contexts/bot-elapsed-context';
import { useTelegramAuth } from '@/components/editor/header/hooks/use-telegram-auth';
import { DeleteBotConfirmDialog } from '../DeleteBotConfirmDialog';
import type { BotProject, BotToken } from '@shared/schema';
import type { BotInfo } from '../bot-types';

/** Свойства карточки бота */
interface BotCardProps {
  /** Данные токена бота */
  token: BotToken;
  /** Проект бота */
  project: BotProject;
  /** Информация о боте из Telegram API */
  projectBotInfo: BotInfo | undefined;
  /** Запущен ли этот бот */
  isThisTokenRunning: boolean;
  /** Свёрнута ли карточка по умолчанию */
  defaultCollapsed?: boolean;
  /** Колбэк при изменении состояния сворачивания */
  onCollapseChange?: (collapsed: boolean) => void;
}

/**
 * Карточка бота
 * @param props - Свойства компонента
 * @returns JSX элемент
 */
export function BotCard({
  token, project, projectBotInfo, isThisTokenRunning,
  defaultCollapsed = false, onCollapseChange,
}: BotCardProps) {
  const {
    editingField, editValue, setEditValue, handleSaveEdit, handleCancelEdit,
    handleStartEdit, getStatusBadge, startBotMutation, stopBotMutation,
    deleteBotMutation,
    allBotStatuses, setSelectedProject, setSelectedBotInfo, setSelectedTokenId,
    setIsProfileSheetOpen, queryClient,
  } = useBotControl();
  /** Только карточки с таймером подписаны на секундный счётчик. */
  const currentElapsedSeconds = useBotElapsedSeconds();

  const { user, isTelegramUser } = useTelegramAuth();

  /** Свёрнута ли карточка */
  const [isCollapsed, setIsCollapsed] = useState<boolean>(defaultCollapsed);

  /** Режим отображения: настройки или переменные */
  const [viewMode, setViewMode] = useState<BotCardViewMode>('settings');

  /** Общий pending state для переменных окружения (виден в обоих режимах) */
  const pending = useEnvPendingChanges(project.id, token.id);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const deletePending =
    deleteBotMutation.isPending && deleteBotMutation.variables === token.id;

  // Синхронизируем с внешним состоянием при его изменении (кнопка "Свернуть все")
  useEffect(() => {
    setIsCollapsed(defaultCollapsed);
  }, [defaultCollapsed]);

  /** Имеет ли текущий пользователь права управления проектом */
  const canManage = user && isTelegramUser(user) ? (user.id === project.ownerId || true) : false;

  /**
   * Переключить состояние сворачивания
   */
  function handleToggleCollapse() {
    const next = !isCollapsed;
    setIsCollapsed(next);
    onCollapseChange?.(next);
  }

  return (
    <>
      <Card className="group/card overflow-hidden rounded-xl border-0 shadow-sm hover:shadow-md dark:hover:shadow-lg transition-all duration-300 bg-gradient-to-br from-card via-card to-card/95 hover:border-border/50">
        <CardContent className="p-4 sm:p-5 space-y-3">
          <BotCardHeader
            token={token} projectBotInfo={projectBotInfo}
            editingField={editingField} editValue={editValue}
            setEditValue={setEditValue} handleSaveEdit={handleSaveEdit}
            handleCancelEdit={handleCancelEdit} handleStartEdit={handleStartEdit}
            getStatusBadge={getStatusBadge} isBotRunning={isThisTokenRunning}
            startBotMutation={startBotMutation}
            stopBotMutation={stopBotMutation}
            onRequestDelete={() => setConfirmDelete(true)}
            deletePending={deletePending}
            onEditProfile={() => {
              setSelectedProject(project);
              setSelectedBotInfo(projectBotInfo ?? null);
              setSelectedTokenId(token.id);
              setIsProfileSheetOpen(true);
            }}
            isProfileLoading={!projectBotInfo}
            tokenId={token.id} projectId={project.id}
            isCollapsed={isCollapsed} onToggleCollapse={handleToggleCollapse}
            showTimer={isThisTokenRunning}
            currentElapsedSeconds={currentElapsedSeconds}
            projectLaunchMode={project.defaultLaunchMode}
          />

          <div className={`transition-all duration-200 overflow-hidden ${isCollapsed ? 'hidden' : ''}`}>
            <Separator className="opacity-40 mb-3" />
            <BotCardInfo
              token={token} project={project}
              editingField={editingField} editValue={editValue}
              setEditValue={setEditValue} handleSaveEdit={handleSaveEdit}
              handleCancelEdit={handleCancelEdit} handleStartEdit={handleStartEdit}
              queryClient={queryClient}
            />
            <BotCardViewToggle mode={viewMode} onModeChange={setViewMode} />
            {isThisTokenRunning && (
              <div className="mt-2 sm:mt-3">
                <BotExecutionTimer
                  tokenId={token.id}
                  currentElapsedSeconds={currentElapsedSeconds}
                  allBotStatuses={allBotStatuses}
                />
              </div>
            )}
            {pending.changesCount > 0 && (
              <BotEnvStagingBar
                changesCount={pending.changesCount}
                isSaving={pending.isSaving}
                onDiscard={pending.discardAll}
                onSave={pending.saveAll}
                onSaveAndRestart={pending.saveAndRestart}
              />
            )}
            {viewMode === 'settings' ? (
              <BotSettingsGrid
                pendingRuntimeMode={pending.getPendingValue('BOT_POLLING_MODE')}
                pendingLaunchMode={pending.getPendingValue('LAUNCH_MODE')}
                pendingAutoRestart={pending.getPendingValue('AUTO_RESTART')}
                pendingMaxAttempts={pending.getPendingValue('MAX_RESTART_ATTEMPTS')}
                restartDefaults={project}
                inheritedDefaults={project.botSettingDefaults}
                getPendingValue={pending.getPendingValue}
                settingsSaving={pending.isSaving}
                projectId={project.id} tokenId={token.id}
                botName={token.name ?? `Бот ${token.id}`}
                userDatabaseEnabled={project.userDatabaseEnabled}
                token={token}
                launchMode={token.inheritLaunchMode ? 'inherit' : token.launchMode}
                projectLaunchMode={project.defaultLaunchMode}
                webhookBaseUrl={token.webhookBaseUrl ?? null}
                webhookSecretToken={token.webhookSecretToken ?? null}
                hasWebhookSecret={token.hasWebhookSecret}
                canManage={canManage}
                onPendingChange={(key, value) => pending.addChange({ action: 'update', type: 'system', key, value })}
              />
            ) : (
              <BotEnvPanel
                projectId={project.id}
                tokenId={token.id}
                token={token}
                adminIds={project.adminIds || ''}
                pending={pending}
              />
            )}
          </div>
        </CardContent>
      </Card>
      <DeleteBotConfirmDialog
        open={confirmDelete}
        onOpenChange={setConfirmDelete}
        token={token}
        projectId={project.id}
        isRunning={isThisTokenRunning}
        pending={deletePending}
        onConfirm={() => deleteBotMutation.mutateAsync(token.id)}
      />
    </>
  );
}
