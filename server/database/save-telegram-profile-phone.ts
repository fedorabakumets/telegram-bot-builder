/** @fileoverview Сохранение полученного из Telegram телефона в зашифрованной сессии. */
import { and, eq } from 'drizzle-orm';
import { projectTelegramAccounts as accounts } from '../../shared/schema/tables/project-telegram-accounts';
import { db } from './db';
import { openProjectTelegramSecret, sealProjectTelegramSecret, type ProjectTelegramSessionSecret } from './project-telegram-account-secrets';

/**
 * Дополняет сессию телефоном, не перезаписывая конкурентную замену ключа.
 * @param projectId - Проект аккаунта.
 * @param accountId - Подключённый аккаунт.
 * @param sessionString - Сессия, для которой получен профиль.
 * @param phone - Номер из подтверждённого ответа Telegram.
 */
export async function saveTelegramProfilePhone(projectId: number, accountId: number, sessionString: string, phone: unknown) {
  if (typeof phone !== 'string' || !/^\+?\d{7,15}$/.test(phone)) return;
  const [row] = await db.select({ ciphertext: accounts.sessionSecret }).from(accounts)
    .where(and(eq(accounts.projectId, projectId), eq(accounts.id, accountId), eq(accounts.sessionVerified, true)));
  if (!row?.ciphertext) return;
  const session = openProjectTelegramSecret<ProjectTelegramSessionSecret>(projectId, accountId, 'session', row.ciphertext);
  if (!session || session.sessionString !== sessionString || session.phone === phone) return;
  await db.update(accounts).set({ sessionSecret: sealProjectTelegramSecret(projectId, accountId, 'session', { ...session, phone }) })
    .where(and(eq(accounts.projectId, projectId), eq(accounts.id, accountId), eq(accounts.sessionSecret, row.ciphertext)));
}
