/** @fileoverview Единая очередь восстановления кэша после разрыва связи без отмены текущих запросов. */
import type { QueryClient, QueryKey } from '@tanstack/react-query';
import { isBotStatusQueryKey } from '@/components/editor/bot/project-bot-statuses-query';

/** Не позволяет нескольким подписчикам запускать одинаковое восстановление одного клиента. */
const pendingRecoveries = new WeakMap<QueryClient, Promise<void>>();
/** Ограничивает одновременное чтение API после восстановления соединения. */
const RECOVERY_CONCURRENCY = 3;

/**
 * Выбирает метаданные и настройки, изменения которых могли быть пропущены без WebSocket.
 * @param queryKey - Полный ключ кэша, включая фильтры и выбранный токен.
 * @returns Признак необходимости сверки с сервером.
 */
export function isReconnectQuery(queryKey: QueryKey): boolean {
  const key = queryKey[0];
  if (key === 'launch-history') return true;
  if (typeof key !== 'string') return false;
  return key === '/api/projects' || isBotStatusQueryKey(key)
    || /^\/api\/projects\/\d+\/(?:tokens(?:\/list|\/\d+\/(?:runtime-settings|env-variables|settings))?|bot\/(?:info|runtime-defaults|launch-default|setting-defaults))$/.test(key);
}

/**
 * Помечает старые снимки и перечитывает только активные запросы ограниченными группами.
 * @param client - Клиент React Query текущей сессии.
 * @returns Завершение общей очереди; повторный вызов использует ту же очередь.
 */
export function recoverQueriesAfterReconnect(client: QueryClient): Promise<void> {
  const pending = pendingRecoveries.get(client);
  if (pending) return pending;
  /** Выполняет инвалидацию один раз и сохраняет уже начавшиеся загрузки. */
  const recover = async (): Promise<void> => {
    await client.invalidateQueries({ predicate: query => isReconnectQuery(query.queryKey), refetchType: 'none' });
    const queries = client.getQueryCache().findAll({ predicate: query => isReconnectQuery(query.queryKey) });
    let cursor = 0;
    /** Берёт следующий активный снимок, не запуская запросы закрытых панелей. */
    const worker = async (): Promise<void> => {
      while (cursor < queries.length) {
        const query = queries[cursor++];
        if (!query.isActive() || client.getQueryCache().get(query.queryHash) !== query) continue;
        await client.refetchQueries({ queryKey: query.queryKey, exact: true, type: 'active' }, { cancelRefetch: false });
      }
    };
    await Promise.all(Array.from({ length: RECOVERY_CONCURRENCY }, worker));
  };
  const recovery = recover().finally(() => pendingRecoveries.delete(client));
  pendingRecoveries.set(client, recovery);
  return recovery;
}
