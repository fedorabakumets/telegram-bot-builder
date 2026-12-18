/** @fileoverview Общая проверка остановки привязанных ботов при изменении подключения Telegram. */
import { and, eq, inArray } from 'drizzle-orm';
import { botInstances } from '@shared/schema';
import { isTokenPendingRestore } from '../bots/restoreState';
import type { ProjectTelegramAccountTransaction } from './project-telegram-accounts-queries';

/** Нельзя отозвать подключение до подтверждения остановки использующих его ботов. */
export class TelegramAccountBotsBusyError extends Error {
  /** Возвращает безопасную для показа причину отказа. */
  constructor() {
    super('Дождитесь завершения запуска или переноса и остановите привязанных ботов. Проверьте связь с исполнителем.');
  }
}

/**
 * Проверяет все привязки по одному снимку исполнителя, включая ботов без строки экземпляра.
 * @param tx - Транзакция, исключающая параллельный запуск.
 * @param projectId - Проект ботов.
 * @param ids - Токены привязанных ботов.
 */
export async function ensureBotsStopped(tx: ProjectTelegramAccountTransaction, projectId: number, ids: number[]) {
  if (!ids.length) return;
  const rows = await tx.select({
    tokenId: botInstances.tokenId, status: botInstances.status, processId: botInstances.processId,
    desiredStatus: botInstances.desiredStatus, desiredUpdatedAt: botInstances.desiredUpdatedAt,
    stoppedAt: botInstances.stoppedAt, errorMessage: botInstances.errorMessage,
  }).from(botInstances).where(and(eq(botInstances.projectId, projectId), inArray(botInstances.tokenId, ids))).for('update');
  if (rows.some(row => row.status !== 'stopped' && row.status !== 'error')) throw new TelegramAccountBotsBusyError();
  const byToken = new Map(rows.map(row => [row.tokenId, row]));
  const { resolveActualBotStatus } = await import('../routes/botManagement/resolve-actual-bot-status');
  const cache = new Map();
  for (const id of ids) {
    const status = await resolveActualBotStatus(projectId, id, byToken.get(id), true, cache);
    if (isTokenPendingRestore(id) || (status !== 'stopped' && status !== 'error')) throw new TelegramAccountBotsBusyError();
  }
}
