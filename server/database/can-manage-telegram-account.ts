/** @fileoverview Проверка доступа владельца проекта к подтверждённому подключённому аккаунту. */
import { and, eq, isNotNull } from 'drizzle-orm';
import { botProjects } from '../../shared/schema/tables/bot-projects';
import { projectTelegramAccounts as accounts } from '../../shared/schema/tables/project-telegram-accounts';
import { db } from './db';

/**
 * Разрешает сетевые операции только для действующей сессии вне паузы.
 * @param projectId - Проект подключённого аккаунта.
 * @param accountId - Карточка аккаунта.
 * @param owner - Пользователь личной браузерной сессии.
 * @returns Принадлежит ли подтверждённое подключение проекту пользователя.
 */
export async function canManageTelegramAccount(projectId: number, accountId: number, owner: number): Promise<boolean> {
  const [row] = await db.select({ id: accounts.id }).from(accounts)
    .innerJoin(botProjects, eq(botProjects.id, accounts.projectId))
    .where(and(eq(accounts.projectId, projectId), eq(accounts.id, accountId), eq(botProjects.ownerId, owner),
      eq(accounts.sessionVerified, true), eq(accounts.paused, false),
      isNotNull(accounts.sessionSecret), isNotNull(accounts.telegramUserId)));
  return !!row;
}
