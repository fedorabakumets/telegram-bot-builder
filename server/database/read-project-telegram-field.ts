/** @fileoverview Личное чтение одного поля подключённого аккаунта владельцем проекта. */
import { and, eq } from 'drizzle-orm';
import { botProjects } from '../../shared/schema/tables/bot-projects';
import { projectTelegramAccounts as accounts } from '../../shared/schema/tables/project-telegram-accounts';
import { db } from './db';
import { openProjectTelegramSecret, type ProjectTelegramSessionSecret } from './project-telegram-account-secrets';

/**
 * Читает одно поле подтверждённого аккаунта своего проекта независимо от Telegram ID аккаунта.
 * @param projectId - Проект подключённого аккаунта.
 * @param accountId - Карточка аккаунта.
 * @param owner - Пользователь личной браузерной сессии.
 * @param field - Единственное запрошенное поле.
 * @returns Значение либо отсутствие доступа.
 */
export async function readProjectTelegramField(projectId: number, accountId: number, owner: number,
  field: 'apiId' | 'apiHash' | 'sessionString' | 'phone'): Promise<string | undefined> {
  const [row] = await db.select({ ciphertext: accounts.sessionSecret }).from(accounts)
    .innerJoin(botProjects, eq(botProjects.id, accounts.projectId))
    .where(and(eq(accounts.projectId, projectId), eq(accounts.id, accountId), eq(botProjects.ownerId, owner),
      eq(accounts.sessionVerified, true)));
  if (!row?.ciphertext) return undefined;
  const value = openProjectTelegramSecret<ProjectTelegramSessionSecret>(projectId, accountId, 'session', row.ciphertext)?.[field];
  return value == null ? undefined : String(value);
}
