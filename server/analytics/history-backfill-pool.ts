/** @fileoverview Отдельное соединение переноса истории, не расходующее пул HTTP-запросов. */
import { Pool } from 'pg';

/**
 * Ограничивает фоновую атомарную транзакцию одним отдельным соединением.
 * @param apiPool - Пул с проверенными настройками подключения приложения.
 * @returns Независимый пул с закрытием свободного соединения через десять секунд.
 */
export function createHistoryBackfillPool(apiPool: Pool): Pool {
  return new Pool({
    ...apiPool.options,
    max: 1,
    min: 0,
    application_name: 'telegram-builder-history-backfill',
    connectionTimeoutMillis: 5_000,
    idleTimeoutMillis: 10_000,
    statement_timeout: 30_000,
    query_timeout: 35_000,
  });
}
