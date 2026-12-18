/** @fileoverview Проверка сохранности сессии при паузе и возобновлении в одноразовой базе. */
import { DatabaseSync, type SQLInputValue } from 'node:sqlite';
import type { Client } from 'pg';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { TelegramAccountBotsBusyError } from './ensure-account-bots-stopped';
import { ProjectTelegramAccountCutoverActiveError } from './project-telegram-account-edit-lock';
import { ProjectTelegramAccountAuthorizationRequiredError } from './project-telegram-accounts-store';
import { setTelegramAccountPaused as setPaused } from './set-telegram-account-paused';
import { getProjectTelegramAccountForBot, getProjectTelegramAccountIdForBot, getProjectTelegramAccountSecrets,
  setProjectTelegramAccountBots } from './project-telegram-accounts-store';
import { sealProjectTelegramSecret } from './project-telegram-account-secrets';
import { sharedTelegramStartError } from '../bots/shared-telegram-start-check';

const fake = vi.hoisted(() => ({ query: vi.fn(), status: vi.fn(), restoring: vi.fn() }));
vi.mock('./db', async () => {
  const { drizzle } = await import('drizzle-orm/node-postgres');
  return { db: drizzle({ client: { query: fake.query } as unknown as Client }) };
});
vi.mock('../routes/botManagement/resolve-actual-bot-status', () => ({ resolveActualBotStatus: fake.status }));
vi.mock('../bots/restoreState', () => ({ isTokenPendingRestore: fake.restoring }));

let memory: DatabaseSync;
let acquired: boolean;
const close = vi.fn(async () => {});

beforeEach(() => {
  memory = new DatabaseSync(':memory:');
  memory.exec(`
    CREATE TABLE bot_projects (id INTEGER PRIMARY KEY);
    INSERT INTO bot_projects VALUES (1), (2);
    CREATE TABLE project_telegram_accounts (id INTEGER, project_id INTEGER, name, session_secret,
      session_fingerprint, session_kind, session_verified, telegram_user_id, telegram_name,
      telegram_username, masked_phone, proxy, proxy_secret, paused, updated_at);
    INSERT INTO project_telegram_accounts VALUES
      (8,1,'карточка','образец','ключ','phone',1,'123','тест','пример','**23','адрес','прокси',0,NULL),
      (9,2,'другая','другой','иной','phone',1,NULL,NULL,NULL,NULL,NULL,NULL,0,NULL);
    CREATE TABLE project_telegram_account_bots (project_id INTEGER, account_id INTEGER, bot_token_id INTEGER);
    INSERT INTO project_telegram_account_bots VALUES (1,8,31),(1,8,32),(2,9,33);
    CREATE TABLE bot_instances (project_id INTEGER, token_id INTEGER, status, process_id, desired_status,
      desired_updated_at, stopped_at, error_message);
    INSERT INTO bot_instances VALUES (1,31,'stopped',NULL,'stopped',NULL,NULL,NULL);
    CREATE TABLE project_telegram_account_cutovers (id INTEGER, project_id INTEGER, account_id INTEGER, phase);
  `);
  acquired = true;
  fake.status.mockResolvedValue('stopped');
  fake.restoring.mockReturnValue(false);
  /** Выполняем реальные запросы Drizzle, заменяя блокировки PostgreSQL и преобразуя логические параметры. */
  fake.query.mockImplementation(({ text, rowMode }, params) => {
    if (text.includes('pg_try_advisory_xact_lock')) return { rows: [{ acquired }] };
    const statement = memory.prepare(text.replace(/ for update\s*$/i, ''));
    statement.setReturnArrays(rowMode === 'array');
    const values: Record<string, SQLInputValue> = {};
    params.forEach((v: SQLInputValue | boolean, i: number) => {
      values[`$${i + 1}`] = typeof v === 'boolean' ? Number(v) : v;
    });
    return { rows: statement.all(values) };
  });
});
afterEach(() => { memory.close(); vi.resetAllMocks(); vi.unstubAllEnvs(); });

/** Нельзя снять привязку или перенести её на другую карточку во время паузы. */
it('защищает привязки приостановленного аккаунта в обоих направлениях', async () => {
  memory.exec("INSERT INTO project_telegram_accounts (id, project_id, name) VALUES (10,1,'другая')");
  await setPaused(1, 8, true, close);
  expect(await getProjectTelegramAccountSecrets(1, 8)).toBeUndefined();
  await expect(setProjectTelegramAccountBots(1, 8, [])).rejects.toThrow('возобновите');
  await expect(setProjectTelegramAccountBots(1, 10, [31])).rejects.toThrow('возобновите');
});

/** У приостановленной привязки запрещены и новый запуск, и команды ранее запущенного процесса. */
it('проверяет паузу каждого связанного бота до запуска и до чтения сессии', async () => {
  vi.stubEnv('PROJECT_TELEGRAM_ACCOUNTS_ENABLED', '1');
  vi.stubEnv('STORAGE_ENCRYPTION_KEY', 'временный ключ изолированной проверки');
  const session = { apiId: '1', apiHash: 'тест', sessionString: 'образец' };
  memory.prepare('UPDATE project_telegram_accounts SET session_secret=?, proxy=NULL, proxy_secret=NULL WHERE id=8')
    .run(sealProjectTelegramSecret(1, 8, 'session', session));
  await setPaused(1, 8, true, close);
  for (const id of [31, 32]) {
    await expect(sharedTelegramStartError(1, id, {})).rejects.toThrow('приостановлена');
    expect(await getProjectTelegramAccountForBot(1, id)).toBeUndefined();
  }
  expect(await getProjectTelegramAccountIdForBot(2, 33)).toBe(9);
  expect(await getProjectTelegramAccountIdForBot(2, 31)).toBeUndefined();
  await setPaused(1, 8, false, close);
  expect(await sharedTelegramStartError(1, 31, { nodes: [] })).toBeUndefined();
  expect(await getProjectTelegramAccountForBot(1, 31)).toMatchObject({ accountId: 8, session });
});

/**
 * Читает все поля аккаунтов и связей.
 * @returns Снимок для проверки сохранности данных.
 */
function snapshot() {
  return {
    cards: memory.prepare('SELECT * FROM project_telegram_accounts ORDER BY id').all(),
    links: memory.prepare('SELECT * FROM project_telegram_account_bots ORDER BY bot_token_id').all(),
  };
}

it('сохраняет все реквизиты и привязки при повторных паузах и возобновлениях', async () => {
  const before = snapshot();
  close.mockImplementationOnce(async () => { expect(snapshot()).toEqual(before); });
  for (const paused of [true, true, false, false]) {
    expect(await setPaused(1, 8, paused, close)).toBe(true);
    expect(snapshot()).toEqual({
      cards: [{ ...before.cards[0], paused: Number(paused), updated_at: expect.any(String) }, before.cards[1]],
      links: before.links,
    });
  }
  expect(fake.status).toHaveBeenCalledTimes(2);
  expect(close).toHaveBeenCalledOnce();
});

it('не меняет чужую карточку и откатывает паузу при сбое брокера', async () => {
  const before = snapshot();
  expect(await setPaused(2, 8, true, close)).toBe(false);
  expect(close).not.toHaveBeenCalled();
  close.mockRejectedValueOnce(new Error('сбой брокера'));
  await expect(setPaused(1, 8, true, close)).rejects.toThrow('сбой брокера');
  expect(snapshot()).toEqual(before);
});

it.each(['session_verified=0', 'session_secret=NULL'])('требует подтверждённую сессию (%s)', async field => {
  memory.exec('UPDATE project_telegram_accounts SET ' + field);
  for (const paused of [true, false]) {
    await expect(setPaused(1, 8, paused, close)).rejects.toBeInstanceOf(ProjectTelegramAccountAuthorizationRequiredError);
  }
  expect(close).not.toHaveBeenCalled();
});

it.each(['running', 'unknown', 'restore', 'lock', 'stored', 'cutover'])('отклоняет паузу при занятости (%s)', async reason => {
  if (reason === 'lock') acquired = false;
  else if (reason === 'restore') fake.restoring.mockReturnValue(true);
  else if (reason === 'stored') memory.exec("UPDATE bot_instances SET status='running'");
  else if (reason === 'cutover') memory.exec("INSERT INTO project_telegram_account_cutovers VALUES(1,1,8,'prepared')");
  else fake.status.mockResolvedValueOnce('stopped').mockResolvedValueOnce(reason);
  const before = snapshot();
  await expect(setPaused(1, 8, true, close)).rejects.toBeInstanceOf(
    reason === 'cutover' ? ProjectTelegramAccountCutoverActiveError : TelegramAccountBotsBusyError);
  expect(close).not.toHaveBeenCalled();
  expect(snapshot()).toEqual(before);
});
