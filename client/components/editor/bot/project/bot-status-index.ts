/** @fileoverview Общий индекс неизменяемого снимка статусов без повторного линейного поиска для каждой карточки. */
import { isTokenOfflineForBulkStart } from '@shared/is-token-offline-for-bulk-start';
import type { BotStatusResponse } from '../bot-types';
/** Слабый ключ освобождает индекс вместе с устаревшим снимком React Query. */
const indexes = new WeakMap<readonly BotStatusResponse[], ReadonlyMap<number, BotStatusResponse>>();
/**
 * Сохраняет семантику первого совпадения tokenId либо instance.tokenId из прежнего Array.find.
 * @param statuses - Неизменяемый снимок всех проектов.
 * @returns Общий индекс по обоим допустимым идентификаторам.
 */
export function botStatusIndex(statuses: readonly BotStatusResponse[]): ReadonlyMap<number, BotStatusResponse> {
  const cached = indexes.get(statuses);
  if (cached) return cached;
  const index = new Map<number, BotStatusResponse>();
  for (const status of statuses) for (const id of [status.tokenId, status.instance?.tokenId]) {
    if (id !== undefined && !index.has(id)) index.set(id, status);
  }
  indexes.set(statuses, index);
  return index;
}
/**
 * Считает доступные офлайн-токены по готовому индексу, сохраняя блокировку ожидающего запуска.
 * @param tokens - Токены проекта.
 * @param index - Общий индекс статусов.
 * @returns Число доступных для массового запуска ботов.
 */
export function countIndexedOfflineBots(tokens: readonly { /** ID токена. */ id: number; /** Разрешён ли запуск. */ isActive?: number | null }[], index: ReadonlyMap<number, BotStatusResponse>): number {
  return tokens.reduce((count, token) => {
    const status = index.get(token.id)?.status;
    return count + Number(status !== 'requested' && status !== 'starting' && isTokenOfflineForBulkStart(status, token.isActive));
  }, 0);
}
