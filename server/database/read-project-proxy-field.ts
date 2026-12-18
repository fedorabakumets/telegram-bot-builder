/** @fileoverview Личное чтение одного реквизита прокси владельцем проекта без выдачи сессии. */
import { and, eq } from 'drizzle-orm';
import { botProjects } from '../../shared/schema/tables/bot-projects';
import { projectTelegramAccounts as accounts } from '../../shared/schema/tables/project-telegram-accounts';
import { db } from './db';
import { openProjectTelegramSecret } from './project-telegram-account-secrets';

/**
 * Расшифровывает только реквизиты прокси подтверждённого аккаунта своего проекта.
 * @param projectId - Проект аккаунта.
 * @param accountId - Подключённый аккаунт.
 * @param owner - Пользователь личной браузерной сессии.
 * @param field - Запрошенный реквизит.
 * @returns Одно поле, пустая строка без реквизита или отсутствие доступа.
 */
export async function readProjectProxyField(projectId: number, accountId: number, owner: number,
  field: 'proxyUsername' | 'proxyPassword'): Promise<string | undefined> {
  const [row] = await db.select({ ciphertext: accounts.proxySecret, proxy: accounts.proxy }).from(accounts)
    .innerJoin(botProjects, eq(botProjects.id, accounts.projectId))
    .where(and(eq(accounts.projectId, projectId), eq(accounts.id, accountId), eq(botProjects.ownerId, owner),
      eq(accounts.sessionVerified, true)));
  if (!row?.proxy) return undefined;
  const credentials = openProjectTelegramSecret<{ /** Логин прокси. */ username?: string;
    /** Пароль прокси. */ password?: string }>(projectId, accountId, 'proxy', row.ciphertext);
  return credentials?.[field === 'proxyUsername' ? 'username' : 'password'] ?? '';
}
