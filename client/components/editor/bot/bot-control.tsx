/**
 * @fileoverview Компонент управления ботами
 *
 * Оркестрирует панель управления ботами:
 * - Загружает данные через useBotQueries
 * - Управляет мутациями через useBotMutations
 * - Предоставляет контекст через BotControlProvider
 * - Рендерит BotControlPanel и BotProfileSheet
 *
 * @module BotControl
 */

import { useState, useEffect, useRef, useCallback } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { BotToken, BotProject } from '@shared/schema';
import { type BotInfo } from './bot-types';
import { resolveBotCanvasStatus } from './canvas/bot-canvas-status';
import { BotRunStatusBadge } from './canvas/bot-run-status-badge';
import { BotProfileSheet } from './profile/BotProfileSheet';
import { BotControlPanel } from './panel/BotControlPanel';
import { BotControlProvider } from './bot-control-context';
import { useBotQueries } from './hooks/use-bot-queries';
import { useBotMutations } from './hooks/use-bot-mutations';
import { useBotProjectEvents } from './hooks/use-bot-project-events';
import { BotElapsedProvider } from './contexts/bot-elapsed-context';
import { useShallowStableValue } from './hooks/use-shallow-stable-value';
import { botStatusIndex } from './project/bot-status-index';

/**
 * Свойства компонента управления ботом
 */
interface BotControlProps {
  /** ID проекта */
  projectId: number;
  /** Название проекта */
  projectName: string;
  /** Callback при запуске бота */
  onBotStarted?: (projectId: number, tokenId: number, botName: string) => void;
  /** Callback при остановке бота */
  onBotStopped?: (projectId: number, tokenId: number) => void;
  /** Callback при удалении бота */
  onBotDeleted?: (projectId: number, tokenId: number) => void;
  /**
   * Callback при создании нового токена через внешний Telegram-бот (WebSocket событие).
   */
  onTokenCreated?: (projectId: number, tokenId: number, tokenName: string) => void;
  /**
   * Callback при получении события bot-started через WebSocket.
   */
  onBotStartedWs?: (projectId: number, tokenId: number) => void;
  /** Список всех проектов для переключателя */
  allProjects?: Array<{ id: number; name: string }>;
  /** Обработчик смены проекта */
  onProjectChange?: (projectId: number) => void;
}

/**
 * Основной компонент управления ботами
 */
export function BotControl({ projectId, onBotStarted, onBotStopped, onBotDeleted, onTokenCreated, onBotStartedWs, allProjects, onProjectChange }: Omit<BotControlProps, 'projectName'> & { projectName?: string }) {
  const [showAddBot, setShowAddBot] = useState(false);
  const [newBotToken, setNewBotToken] = useState('');
  const [projectForNewBot, setProjectForNewBot] = useState<number | null>(null);

  const [editingField, setEditingField] = useState<{ tokenId: number; field: string } | null>(null);
  const [editValue, setEditValue] = useState('');

  const [isProfileSheetOpen, setIsProfileSheetOpen] = useState(false);
  const [selectedProject, setSelectedProject] = useState<BotProject | null>(null);
  const [selectedBotInfo, setSelectedBotInfo] = useState<BotInfo | null>(null);
  const [selectedTokenId, setSelectedTokenId] = useState<number | null>(null);

  /** Локальное время старта бота — устанавливается сразу при запуске, до прихода instance из API */
  const localStartTimesRef = useRef<Record<number, number>>({});

  const queryClient = useQueryClient();

  const {
    projects,
    projectsLoading,
    allTokens,
    allTokensFlat,
    allBotStatuses,
    allBotInfos,
    refetchStatuses,
  } = useBotQueries({ botInfoProjectId: projectId });

  // Подписываемся на real-time события проектов через WebSocket
  useBotProjectEvents(projects, { onTokenCreated, onBotStarted: onBotStartedWs });

  const {
    startBotMutation: rawStartBotMutation,
    stopBotMutation: rawStopBotMutation,
    deleteBotMutation: rawDeleteBotMutation,
    createBotMutation,
    parseBotInfoMutation,
    updateBotInfoMutation,
    attachExistingTokenMutation,
    restartAllBotsMutation: rawRestartAllBotsMutation,
    startOfflineAllMutation: rawStartOfflineAllMutation,
    isParsingBot,
  } = useBotMutations({
    allTokensFlat,
    onBotStarted: (pid, tokenId, botName) => {
      // Фиксируем время старта локально — сразу, не дожидаясь instance из API
      localStartTimesRef.current[tokenId] = Date.now();
      onBotStarted?.(pid, tokenId, botName);
    },
    onBotStopped: (pid, tokenId) => {
      // Сбрасываем локальное время и счётчик при остановке
      delete localStartTimesRef.current[tokenId];
      onBotStopped?.(pid, tokenId);
    },
    onBotDeleted,
    newBotToken,
    projectForNewBot,
    existingTokensCount: allTokensFlat.length,
    allTokensFlatFull: allTokensFlat,
    onBotAdded: () => {
      setShowAddBot(false);
      setNewBotToken('');
      setProjectForNewBot(null);
    },
  });

  /** TanStack создаёт оболочки результатов заново; неизменные поля не должны будить все карточки. */
  const startBotMutation = useShallowStableValue(rawStartBotMutation);
  const stopBotMutation = useShallowStableValue(rawStopBotMutation);
  const deleteBotMutation = useShallowStableValue(rawDeleteBotMutation);
  const restartAllBotsMutation = useShallowStableValue(rawRestartAllBotsMutation);
  const startOfflineAllMutation = useShallowStableValue(rawStartOfflineAllMutation);
  const infosSnapshot = useShallowStableValue(allBotInfos);
  const statusesByToken = botStatusIndex(allBotStatuses);

  // Обновление статусов при возвращении на вкладку
  useEffect(() => {
    const handleVisibility = () => {
      if (!document.hidden) refetchStatuses();
    };
    document.addEventListener('visibilitychange', handleVisibility);
    return () => document.removeEventListener('visibilitychange', handleVisibility);
  }, [refetchStatuses]);

  /** Начинает редактирование без изменения ссылки обработчика при обновлении терминала. */
  const handleStartEdit = useCallback((tokenId: number, field: string, currentValue: string) => {
    setEditingField({ tokenId, field });
    setEditValue(currentValue || '');
  }, []);

  /** Сохраняет актуальный черновик; предыдущие значения не замыкаются в стабильном callback. */
  const handleSaveEdit = useCallback(() => {
    if (!editingField) return;
    const trimmed = editValue.trim();
    if (trimmed) {
      updateBotInfoMutation.mutate({ tokenId: editingField.tokenId, field: editingField.field, value: trimmed });
    }
    setEditingField(null);
  }, [editingField, editValue, updateBotInfoMutation.mutate]);

  /** Закрывает редактирование, сохраняя стабильность команд контекста. */
  const handleCancelEdit = useCallback(() => {
    setEditingField(null);
    setEditValue('');
  }, []);

  /** Добавляет токен из актуальной формы выбранного проекта. */
  const handleAddBot = useCallback((selectedTokenId?: number | null) => {
    if (!projectForNewBot) return;
    if (selectedTokenId) {
      attachExistingTokenMutation.mutate({ tokenId: selectedTokenId, targetProjectId: projectForNewBot });
    } else {
      if (!newBotToken.trim()) return;
      parseBotInfoMutation.mutate({ token: newBotToken.trim(), projectId: projectForNewBot });
    }
  }, [projectForNewBot, newBotToken, attachExistingTokenMutation.mutate, parseBotInfoMutation.mutate]);

  /** Все карточки используют один индекс вместо линейного поиска при каждом рендере бейджа. */
  const getStatusBadge = useCallback((token: Pick<BotToken, 'id' | 'isDefault' | 'isActive' | 'authorizationError'>) => {
    const status = statusesByToken.get(token.id);
    /** Список и холст показывают статусы по одним правилам. */
    return <BotRunStatusBadge status={resolveBotCanvasStatus({
      frozen: status?.frozen, authorizationError: token.authorizationError, isActive: token.isActive,
      isRunning: status?.status === 'running', unknown: !status || status.status === 'unknown',
      hasFailure: status?.status === 'error',
    })} />;
  }, [statusesByToken]);

  /** Открытие профиля и обновление родителя не распространяют прежние данные всем потребителям. */
  const controlValue = useShallowStableValue({
      allBotStatuses,
      /** Пустые слоты сохраняют соответствие projects[index], даже когда getMe загружен только для выбранного проекта. */
      allBotInfos: infosSnapshot,
      editingField,
      editValue,
      setEditValue,
      handleStartEdit,
      handleSaveEdit,
      handleCancelEdit,
      getStatusBadge,
      startBotMutation,
      stopBotMutation,
      deleteBotMutation,
      restartAllBotsMutation,
      startOfflineAllMutation,
      setSelectedProject,
      setSelectedBotInfo,
      setSelectedTokenId,
      setIsProfileSheetOpen,
      queryClient,
      setShowAddBot,
      setProjectForNewBot,
      allTokensFlat,
  });
  return (
    <BotElapsedProvider statuses={allBotStatuses} localStartTimesRef={localStartTimesRef}>
    <BotControlProvider value={controlValue}>
      <BotControlPanel
        projectsLoading={projectsLoading}
        projects={projects}
        allTokens={allTokens}
        showAddBot={showAddBot}
        projectForNewBot={projectForNewBot}
        newBotToken={newBotToken}
        setNewBotToken={setNewBotToken}
        /** Сохраняем выбранный режим до завершения привязки существующего токена. */
        isParsingBot={isParsingBot || attachExistingTokenMutation.isPending}
        createBotMutation={createBotMutation}
        handleAddBot={handleAddBot}
        allProjects={allProjects}
        currentProjectId={projectId}
        onProjectChange={onProjectChange}
      />

      <BotProfileSheet
        projectId={selectedProject?.id || 0}
        tokenId={selectedTokenId}
        botInfo={selectedBotInfo}
        onProfileUpdated={() => {
          queryClient.invalidateQueries({ queryKey: ['/api/projects/bot/info'] });
        }}
        isOpen={isProfileSheetOpen}
        onClose={() => setIsProfileSheetOpen(false)}
      />
    </BotControlProvider>
    </BotElapsedProvider>
  );
}
