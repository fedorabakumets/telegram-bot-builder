/** @fileoverview Транзакционная пауза подтверждённой сессии Telegram с сохранением привязок и реквизитов. */
import { and, eq, sql } from 'drizzle-orm';
import { projectTelegramAccountBots as bindings, projectTelegramAccounts as accounts } from '@shared/schema';
import { db } from './db';
import { ensureBotsStopped, TelegramAccountBotsBusyError } from './ensure-account-bots-stopped';
import { telegramCutoverLockNamespace } from './project-telegram-account-cutover-journal';
import { assertProjectTelegramAccountEditable } from './project-telegram-account-edit-lock';
import { lockTelegramAccountProject } from './project-telegram-accounts-queries';
import { ProjectTelegramAccountAuthorizationRequiredError } from './project-telegram-accounts-store';

/**
 * На паузе закрывает клиент без выхода из Telegram. При возобновлении разрешает подключение по запросу.
 * @param projectId - Проект владельца.
 * @param accountId - Карточка с подтверждённой сессией.
 * @param paused - Требуемое состояние паузы.
 * @param closeClient - Остановка клиента брокером с ошибкой при отсутствии подтверждения.
 * @returns Истина при достижении нужного состояния, ложь при отсутствии карточки в указанном проекте.
 */
export async function setTelegramAccountPaused(
  projectId: number, accountId: number, paused: boolean, closeClient: () => Promise<void>,
): Promise<boolean> {
  return db.transaction(async tx => {
    /** Исключаем параллельный запуск ботов до фиксации нового состояния сессии. */
    const lock = await tx.execute<{ acquired: boolean }>(sql`
      SELECT pg_try_advisory_xact_lock(${telegramCutoverLockNamespace}::int, ${projectId}::int) AS acquired
    `);
    if (lock.rows[0]?.acquired !== true) throw new TelegramAccountBotsBusyError();
    if (!await lockTelegramAccountProject(tx, projectId)) return false;
    await assertProjectTelegramAccountEditable(tx, projectId);
    const scope = and(eq(accounts.projectId, projectId), eq(accounts.id, accountId));
    const [account] = await tx.select({
      paused: accounts.paused,
      verified: accounts.sessionVerified,
      hasSession: sql<boolean>`${accounts.sessionSecret} IS NOT NULL`,
    }).from(accounts).where(scope).for('update');
    if (!account) return false;
    if (!account.verified || !account.hasSession) throw new ProjectTelegramAccountAuthorizationRequiredError();
    if (Boolean(account.paused) === paused) return true;
    if (paused) {
      const bots = await tx.select({ tokenId: bindings.botTokenId }).from(bindings)
        .where(and(eq(bindings.projectId, projectId), eq(bindings.accountId, accountId))).for('update');
      await ensureBotsStopped(tx, projectId, bots.map(bot => bot.tokenId));
      await closeClient();
    }
    await tx.update(accounts).set({ paused, updatedAt: new Date() }).where(scope);
    return true;
  });
}
