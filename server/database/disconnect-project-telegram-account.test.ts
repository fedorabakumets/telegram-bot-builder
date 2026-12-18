/** @fileoverview Проверка транзакций отключения и удаления на одноразовых данных в памяти. */
import { DatabaseSync, type SQLInputValue } from 'node:sqlite';
import type { Client } from 'pg';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { disconnectProjectTelegramAccount as disconnect, TelegramAccountBotsBusyError } from './disconnect-project-telegram-account';
import { ProjectTelegramAccountBindingLockedError } from './project-telegram-accounts-store';
import { ProjectTelegramAccountCutoverActiveError } from './project-telegram-account-edit-lock';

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
      telegram_username, masked_phone, proxy, proxy_secret, updated_at, paused INTEGER NOT NULL DEFAULT 0);
    INSERT INTO project_telegram_accounts VALUES
      (8,1,'карточка','образец','ключ','phone',1,'123','тест','пример','**23','адрес','прокси',NULL,1),
      (9,2,'другая','другой','иной','phone',1,NULL,NULL,NULL,NULL,NULL,NULL,NULL,0);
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
  /** Выполняем запросы Drizzle с подменой только блокировок и формата параметров PostgreSQL. */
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
afterEach(() => { memory.close(); vi.resetAllMocks(); });

/**
 * Читает карточки и привязки для проверки целостности транзакции.
 * @returns Снимок обеих таблиц
 */
function snapshot() {
  return {
    cards: memory.prepare('SELECT * FROM project_telegram_accounts ORDER BY id').all(),
    links: memory.prepare('SELECT bot_token_id FROM project_telegram_account_bots ORDER BY bot_token_id').all(),
  };
}

/** Отключение сбрасывает паузу вместе с данными старой сессии. */
it('оставляет название и прокси, очищает сессию и профиль, снимает только свои привязки', async () => {
  const before = snapshot();
  close.mockImplementationOnce(async () => { expect(snapshot()).toEqual(before); });
  expect(await disconnect(1, 8, 'disconnect', close)).toBe(true);
  expect(close).toHaveBeenCalledOnce();
  expect(fake.status).toHaveBeenCalledTimes(2);
  expect(snapshot()).toEqual({
    cards: [{ ...before.cards[0], session_secret: null, session_fingerprint: null, session_kind: null,
      session_verified: 0, paused: 0, telegram_user_id: null, telegram_name: null, telegram_username: null,
      masked_phone: null, updated_at: expect.any(String) }, before.cards[1]],
    links: [{ bot_token_id: 33 }],
  });
});

it('удаляет только выбранную карточку и её связи', async () => {
  const before = snapshot();
  expect(await disconnect(1, 8, 'delete', close)).toBe(true);
  expect(close).toHaveBeenCalledOnce();
  expect(snapshot()).toEqual({ cards: [before.cards[1]], links: [{ bot_token_id: 33 }] });
  expect(await disconnect(1, 8, 'delete', close)).toBe(false);
  expect(close).toHaveBeenCalledOnce();
});

it('не обращается к брокеру при удалении пустой карточки', async () => {
  memory.exec('INSERT INTO project_telegram_accounts(id,project_id) VALUES(10,1)');
  expect(await disconnect(1, 10, 'delete', close)).toBe(true);
  expect(close).not.toHaveBeenCalled();
});

it.each(['disconnect', 'delete'] as const)('отказывает чужому проекту и сохраняет данные при сбое брокера (%s)', async action => {
  const before = snapshot();
  expect(await disconnect(2, 8, action, close)).toBe(false);
  expect(close).not.toHaveBeenCalled();
  close.mockRejectedValueOnce(new Error('сбой брокера'));
  await expect(disconnect(1, 8, action, close)).rejects.toThrow('сбой брокера');
  expect(snapshot()).toEqual(before);
});

it.each(['running', 'starting', 'requested', 'unknown', 'restore', 'lock', 'stored'])('не отключает занятый аккаунт (%s)', async reason => {
  if (reason === 'lock') acquired = false;
  else if (reason === 'restore') fake.restoring.mockReturnValue(true);
  else if (reason === 'stored') memory.exec("UPDATE bot_instances SET status='running'");
  else fake.status.mockResolvedValueOnce('stopped').mockResolvedValueOnce(reason);
  const before = snapshot();
  await expect(disconnect(1, 8, 'delete', close)).rejects.toBeInstanceOf(TelegramAccountBotsBusyError);
  expect(close).not.toHaveBeenCalled();
  expect(snapshot()).toEqual(before);
});

it.each(['prepared', 'shared-ready'])('защищает перенос в фазе %s', async phase => {
  memory.prepare('INSERT INTO project_telegram_account_cutovers VALUES(1,1,8,?)').run(phase);
  const before = snapshot();
  await expect(disconnect(1, 8, 'disconnect', close)).rejects.toBeInstanceOf(
    phase === 'prepared' ? ProjectTelegramAccountCutoverActiveError : ProjectTelegramAccountBindingLockedError);
  expect(close).not.toHaveBeenCalled();
  expect(snapshot()).toEqual(before);
});
