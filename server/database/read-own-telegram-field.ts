/** @fileoverview Чтение отдельного поля с проверкой обеих принадлежностей в одном запросе. */
import { and, eq } from 'drizzle-orm';
import { botProjects, projectTelegramAccounts as accounts } from '@shared/schema';
import { db } from './db';
import { openProjectTelegramSecret, type ProjectTelegramSessionSecret } from './project-telegram-account-secrets';

/**
 * Открывает только подтверждённую сессию владельца проекта с тем же Telegram ID.
 * @param projectId - Проект
 * @param accountId - Карточка аккаунта
 * @param owner - Пользователь браузерной сессии
 * @param field - Выбранное поле
 * @returns Значение или отсутствие доступа
 */
export async function readOwnTelegramField(projectId: number, accountId: number, owner: number,
  field: 'apiId' | 'apiHash' | 'sessionString'): Promise<string | undefined> {
  const [row] = await db.select({ ciphertext: accounts.sessionSecret }).from(accounts)
    .innerJoin(botProjects, eq(botProjects.id, accounts.projectId))
    .where(and(eq(accounts.projectId, projectId), eq(accounts.id, accountId), eq(botProjects.ownerId, owner),
      eq(accounts.telegramUserId, String(owner)), eq(accounts.sessionVerified, true)));
  if (!row?.ciphertext) return;
  const value = openProjectTelegramSecret<ProjectTelegramSessionSecret>(
    projectId, accountId, 'session', row.ciphertext)?.[field];
  return value == null ? undefined : String(value);
}
