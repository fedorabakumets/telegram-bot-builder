/**
 * @fileoverview Хук для запросов данных ботов
 *
 * Инкапсулирует все useQuery/useQueries вызовы для панели управления ботами:
 * - Список проектов
 * - Токены по каждому проекту
 * - Статусы ботов одним запросом на проект (`GET …/bot/statuses`)
 * - Информация о ботах (getMe) по каждому проекту
 *
 * Важно: allTokens НЕ фильтруется — индексы сохраняются в соответствии с projects,
 * иначе токены отображались бы под неправильными проектами (botUsername и др. поля
 * не совпадали бы с нужным ботом).
 *
 * @module use-bot-queries
 */

import { useCallback, useMemo } from 'react';
import { useQuery, useQueries } from '@tanstack/react-query';
import { apiRequest } from '@/queryClient';
import { type BotProject, BotToken } from '@shared/schema';
import type { BotStatusResponse } from '../bot-types';
import type { BotInfo } from '../bot-types';
import { useTelegramAuth } from '@/components/editor/header/hooks/use-telegram-auth';
import { isTelegramUser } from '@/types/telegram-user';
import { botInfoQueryPolicy } from './bot-info-query-policy';
import { projectBotStatusesQueryKey } from '../project-bot-statuses-query';
import { combineStatusSnapshots, combineTokenSnapshots } from './bot-query-snapshots';

/**
 * Результат хука запросов ботов
 */
export interface BotQueriesResult {
  /** Список проектов */
  projects: BotProject[];
  /** Загружаются ли проекты */
  projectsLoading: boolean;
  /** Токены по каждому проекту (индекс совпадает с projects) */
  allTokens: BotToken[][];
  /** Все токены в плоском массиве с projectId */
  allTokensFlat: (BotToken & { projectId: number })[];
  /** Статусы ботов */
  allBotStatuses: BotStatusResponse[];
  /** Информация о ботах из Telegram API */
  allBotInfos: (BotInfo | undefined)[];
  /** Функции для ручного обновления статусов */
  refetchStatuses: () => void;
}

/**
 * Опции хука запросов ботов
 */
export interface UseBotQueriesOptions {
  /**
   * Грузить GET …/bot/info (Telegram getMe) по каждому проекту.
   * false — только проекты, токены и статусы (терминалы, авторегистрация).
   */
  includeBotInfo?: boolean;
}

/**
 * Хук для получения всех данных ботов
 * @param options - Опции: нужен ли getMe по всем проектам
 * @returns Проекты, токены, статусы и (опционально) профили ботов
 */
export function useBotQueries(options?: UseBotQueriesOptions): BotQueriesResult {
  const includeBotInfo = options?.includeBotInfo !== false;
  const { user } = useTelegramAuth();
  const userId = user && isTelegramUser(user) ? user.id : 'anon';

  const { data: projects = [], isLoading: projectsLoading } = useQuery<BotProject[]>({
    queryKey: ['/api/projects', userId],
    queryFn: ({ signal }) => apiRequest('GET', '/api/projects', undefined, { signal }),
  });

  const allTokens = useQueries({
    queries: projects.map(project => ({
      queryKey: [`/api/projects/${project.id}/tokens`],
      queryFn: ({ signal }) => apiRequest('GET', `/api/projects/${project.id}/tokens`, undefined, { signal }),
      enabled: projects.length > 0,
      /** Открытие ещё одного терминала использует уже загруженный снимок токенов. */
      staleTime: 30000,
    })),
    combine: combineTokenSnapshots,
  });

  /** Снимок сохраняет порядок проектов, включая проекты без токенов. */
  const allTokensFlat = useMemo(
    () =>
      allTokens.flatMap((tokens, idx) =>
        tokens.map(token => ({ ...token, projectId: projects[idx]?.id })),
      ),
    [allTokens, projects],
  );

  const statusResults = useQueries({
    queries: projects.map((project) => ({
      queryKey: projectBotStatusesQueryKey(project.id),
      queryFn: ({ signal }) =>
        apiRequest('GET', `/api/projects/${project.id}/bot/statuses`, undefined, { signal }) as Promise<{
          statuses: BotStatusResponse[];
        }>,
      enabled: projects.length > 0,
      /** Несколько панелей делят один свежий снимок, не перезапуская загрузку при монтировании. */
      staleTime: 10000,
      refetchInterval: 15000,
      refetchIntervalInBackground: false,
    })),
    combine: combineStatusSnapshots,
  });

  const allBotStatuses = statusResults.statuses;

  const botInfoResults = useQueries({
    queries: projects.map((project, idx) => {
      /** Точный tokenId связывает разрешение запроса с токеном, который проверит сервер. */
      const policy = botInfoQueryPolicy(allTokens[idx], allBotStatuses, includeBotInfo);
      return {
        queryKey: [`/api/projects/${project.id}/bot/info`, policy.tokenId],
        queryFn: ({ signal }) => apiRequest('GET', `/api/projects/${project.id}/bot/info?tokenId=${policy.tokenId}`, undefined, { signal }),
        enabled: policy.enabled,
        refetchInterval: policy.refetchInterval,
        retry: false,
        refetchIntervalInBackground: false,
        staleTime: 30000,
        // Сохраняем предыдущие данные при рефетче — аватарки не мигают
        placeholderData: (prev: BotInfo | undefined) => prev,
      };
    }),
  });

  // Не фильтруем undefined — сохраняем индексы в соответствии с projects
  const allBotInfos = botInfoResults.map(q => q.data ?? undefined) as (BotInfo | undefined)[];

  /** Возврат на вкладку не отменяет загрузку, которую уже начал другой наблюдатель. */
  const refetchStatuses = useCallback(() => {
    statusResults.refetch.forEach(refetch => { void refetch({ cancelRefetch: false }); });
  }, [statusResults.refetch]);

  return {
    projects,
    projectsLoading,
    allTokens,
    allTokensFlat,
    allBotStatuses,
    allBotInfos,
    refetchStatuses,
  };
}
