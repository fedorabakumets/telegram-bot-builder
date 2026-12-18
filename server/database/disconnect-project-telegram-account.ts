/** @fileoverview Отключение сессии или удаление карточки проекта после остановки клиента Telegram. */
import { and, eq, sql } from 'drizzle-orm';
import { projectTelegramAccountBots as bindings, projectTelegramAccounts as accounts } from '@shared/schema';
import { ensureBotsStopped, TelegramAccountBotsBusyError } from './ensure-account-bots-stopped';
import { db } from './db';
import { telegramCutoverLockNamespace } from './project-telegram-account-cutover-journal';
import { assertProjectTelegramAccountEditable } from './project-telegram-account-edit-lock';
import { lockTelegramAccountProject } from './project-telegram-accounts-queries';
import { ProjectTelegramAccountBindingLockedError } from './project-telegram-accounts-store';

/** Сохраняет прежний импорт ошибки для маршрута отключения. */
export { TelegramAccountBotsBusyError };

/**
 * Закрывает локальный клиент без выхода из Telegram, после чего снимает привязки и очищает данные.
 * @param projectId - Проект, правами на который располагает пользователь.
 * @param accountId - Идентификатор карточки внутри проекта.
 * @param action - Оставить карточку с прокси либо удалить её полностью.
 * @param closeClient - Подтверждённое отключение клиента у брокера, при отказе прерывает транзакцию.
 * @returns Существовала ли карточка в выбранном проекте.
 */
export async function disconnectProjectTelegramAccount(
  projectId: number, accountId: number, action: 'disconnect' | 'delete', closeClient: () => Promise<void>,
): Promise<boolean> {
  return db.transaction(async tx => {
    /** Обычные запуски держат разделяемый захват этого же ключа до передачи команды исполнителю. */
    const lock = await tx.execute<{ acquired: boolean }>(sql`
      SELECT pg_try_advisory_xact_lock(${telegramCutoverLockNamespace}::int, ${projectId}::int) AS acquired
    `);
    if (lock.rows[0]?.acquired !== true) throw new TelegramAccountBotsBusyError();
    if (!await lockTelegramAccountProject(tx, projectId)) return false;
    const scope = and(eq(accounts.projectId, projectId), eq(accounts.id, accountId));
    const [account] = await tx.select({ hasSession: sql<boolean>`${accounts.sessionSecret} IS NOT NULL` })
      .from(accounts).where(scope).for('update');
    if (!account) return false;
    await assertProjectTelegramAccountEditable(tx, projectId);
    const migrated = await tx.execute(sql`
      SELECT id FROM project_telegram_account_cutovers
      WHERE project_id = ${projectId} AND account_id = ${accountId} AND phase = 'shared-ready' LIMIT 1
    `);
    if (migrated.rows.length) throw new ProjectTelegramAccountBindingLockedError();
    const linked = and(eq(bindings.projectId, projectId), eq(bindings.accountId, accountId));
    const bots = await tx.select({ tokenId: bindings.botTokenId }).from(bindings).where(linked).for('update');
    await ensureBotsStopped(tx, projectId, bots.map(bot => bot.tokenId));
    if (account.hasSession) await closeClient();
    await tx.delete(bindings).where(linked);
    if (action === 'delete') {
      await tx.delete(accounts).where(scope);
    } else {
      await tx.update(accounts).set({
        /** При следующей авторизации пауза старой сессии не действует. */
        sessionSecret: null, sessionFingerprint: null, sessionKind: null, sessionVerified: false, paused: false,
        telegramUserId: null, telegramName: null, telegramUsername: null, maskedPhone: null, updatedAt: new Date(),
      }).where(scope);
    }
    return true;
  });
}
