/** @fileoverview Общий выбор прокси проекта и его аккаунтов без передачи реквизитов браузеру. */
import { eq } from 'drizzle-orm';
import { projectTelegramAccounts as accounts } from '@shared/schema';
import type { ProjectTelegramAccountProxyInput as Input } from '@shared/project-telegram-accounts';
import { db, pool } from './db';
import { decodeLibrary } from './account-proxy-library-model';
import { openProjectTelegramSecret, sealProjectTelegramSecret } from './project-telegram-account-secrets';

/**
 * Собирает доступные варианты только из указанного проекта.
 * @param project - Проверенный проект владельца.
 * @returns Серверные записи с ключами, уникальными в пределах проекта.
 */
export async function projectProxyCatalog(project: number) {
  const items = new Map<string, Input>();
  const result = await pool.query('SELECT id, secret FROM project_telegram_proxies WHERE project_id=$1 ORDER BY id', [project]);
  for (const row of result.rows) {
    const input = openProjectTelegramSecret<Input>(project, row.id, 'project-proxy', row.secret);
    if (input) items.set('project:' + row.id, input);
  }
  const rows = await db.select({ id: accounts.id, proxy: accounts.proxy, secret: accounts.proxySecret })
    .from(accounts).where(eq(accounts.projectId, project)).orderBy(accounts.id);
  for (const row of rows) {
    const { current, saved } = decodeLibrary(project, row.id, row.proxy, row.secret);
    for (const entry of current ? [current, ...saved] : saved) {
      items.set('account:' + row.id + ':' + entry.id, entry.input);
    }
  }
  return items;
}

/**
 * Привязывает шифротекст к заранее выделенному номеру записи.
 * @param project - Проект владельца.
 * @param input - Проверенные параметры.
 * @returns Ключ сохранённого варианта.
 */
export async function addProjectProxy(project: number, input: Input) {
  const { rows } = await pool.query("SELECT nextval(pg_get_serial_sequence('project_telegram_proxies','id'))::int AS id");
  const id = rows[0].id;
  const secret = sealProjectTelegramSecret(project, id, 'project-proxy', input);
  await pool.query('INSERT INTO project_telegram_proxies(id, project_id, secret) VALUES ($1,$2,$3)', [id, project, secret]);
  return 'project:' + id;
}

/**
 * Удаляет только независимую запись без изменения подключённых аккаунтов.
 * @param project - Проект владельца.
 * @param id - Номер записи.
 * @returns Результат удаления.
 */
export async function deleteProjectProxy(project: number, id: number) {
  return pool.query('DELETE FROM project_telegram_proxies WHERE project_id=$1 AND id=$2', [project, id]);
}
