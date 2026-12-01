/**
 * @fileoverview Загрузка live-логов из bot_logs при открытии терминала
 * @description Периодический refetch подстраховывает пропуски WebSocket без F5
 * @module terminal/use-terminal-logs-hydration
 */

import { useEffect, useRef } from 'react';
import { useQuery } from '@tanstack/react-query';
import { apiRequest } from '@/queryClient';
import type { BotLog } from '@shared/schema';
import { useBotLogActions } from '@/components/editor/bot/contexts/bot-logs-context';
import { botLogToTerminalLine } from './bot-log-utils';
import { sameTerminalLogSnapshot } from './same-terminal-log-snapshot';

/** Параметры хука */
interface UseTerminalLogsHydrationParams {
  /** ID проекта */
  projectId?: number;
  /** ID токена бота */
  tokenId?: number;
}

/**
 * Подгружает live-логи из таблицы bot_logs в BotLogsContext
 * @param params - projectId и tokenId
 */
export function useTerminalLogsHydration({ projectId, tokenId }: UseTerminalLogsHydrationParams): void {
  const { replaceLaunchLogs } = useBotLogActions();
  const logKey = projectId && tokenId ? `${projectId}-${tokenId}` : null;
  /** Сравнение ограничено текущим терминалом и не переносит снимок между проектами или токенами. */
  const applied = useRef<{ /** Терминал применённого снимка. */ key: string; /** Исходные строки, включая запуск. */ entries: BotLog[];
    /** Преобразование повторного снимка используется без повторного создания дат и строк. */ lines: ReturnType<typeof botLogToTerminalLine>[] }>();

  const { data } = useQuery({
    queryKey: ['/api/projects', projectId, 'tokens', tokenId, 'logs', 'current-launch'],
    queryFn: async () => {
      const requestedAt = Date.now();
      const entries: BotLog[] = await apiRequest('GET', `/api/projects/${projectId}/tokens/${tokenId}/logs`);
      return { entries, requestedAt };
    },
    enabled: !!projectId && !!tokenId,
    staleTime: 3_000,
    refetchInterval: 8_000,
  });

  useEffect(() => {
    if (!logKey || !data) { applied.current = undefined; return; }
    const lines = applied.current?.key === logKey && sameTerminalLogSnapshot(applied.current.entries, data.entries)
      ? applied.current.lines : data.entries.map(botLogToTerminalLine);
    /** Равный HTTP-снимок всё равно сверяется с новыми WS-строками и сбросами в самом хранилище. */
    replaceLaunchLogs(logKey, lines, data.requestedAt);
    applied.current = { key: logKey, entries: data.entries, lines };
  }, [logKey, data, replaceLaunchLogs]);
}
