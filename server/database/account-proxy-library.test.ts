/** @fileoverview Проверка хранения и переключения прокси в одноразовой базе с поддержкой паузы аккаунтов. */
import { DatabaseSync, type SQLInputValue } from 'node:sqlite';
import type { Client } from 'pg';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { addAccountProxy as add, listAccountProxies as list, removeAccountProxy as remove } from './account-proxy-library';
import { selectAccountProxy as select } from './select-account-proxy';
import { getProjectTelegramAccountSecrets as read } from './project-telegram-account-credential-read';
import { setProjectTelegramAccountProxy as setProxy } from './project-telegram-account-credential-store';
import { sealProjectTelegramSecret as seal } from './project-telegram-account-secrets';

const fake = vi.hoisted(() => ({ status: vi.fn(), query: vi.fn(), check: vi.fn(), broker: vi.fn() }));
vi.mock('./db', async () => {
  const { drizzle } = await import('drizzle-orm/node-postgres');
  return { db: drizzle({ client: { query: fake.query } as unknown as Client }) };
});
vi.mock('../bots/project-telegram-accounts/test-proxy-connection', () => ({ testProxyConnection: fake.check }));
vi.mock('../bots/project-telegram-broker-client', () => ({ callProjectTelegramBroker: fake.broker }));

vi.mock('../routes/botManagement/resolve-actual-bot-status', () => ({ resolveActualBotStatus: fake.status }));
vi.mock('../bots/restoreState', () => ({ isTokenPendingRestore: () => false }));

let memory: DatabaseSync;
let acquired: boolean;
const legacy = { type: 'socks5', host: 'a.example.org', port: 1080 } as const;
const auth = { username: 'old-user', password: 'old-password' };
const next = { type: 'http', host: 'b.example.org', port: 3128, username: 'new-user', password: 'new-password' } as const;
const session = { apiId: '123', apiHash: 'test', sessionString: 'test-session' };

beforeEach(() => {
  vi.stubEnv('STORAGE_ENCRYPTION_KEY', 'ключ временной базы для тестов');
  memory = new DatabaseSync(':memory:');
  memory.exec(`
    CREATE TABLE bot_projects (id INTEGER PRIMARY KEY);
    INSERT INTO bot_projects VALUES (1), (2);
    CREATE TABLE project_telegram_accounts (id INTEGER, project_id INTEGER, session_secret,
      session_verified, paused INTEGER NOT NULL DEFAULT 0, proxy, proxy_secret, updated_at, name, masked_phone,
      telegram_user_id, telegram_name, telegram_username, session_kind);
    CREATE TABLE bot_instances (project_id INTEGER, token_id INTEGER, status, process_id, desired_status,
      desired_updated_at, stopped_at, error_message);
    CREATE TABLE project_telegram_account_bots (project_id INTEGER, account_id INTEGER, bot_token_id INTEGER);
    CREATE TABLE project_telegram_account_cutovers (id INTEGER, project_id INTEGER, account_id INTEGER, phase);
  `);
  memory.prepare(`INSERT INTO project_telegram_accounts
    (id, project_id, session_secret, session_verified, proxy, proxy_secret) VALUES (8,1,?,1,?,?)`).run(
    seal(1, 8, 'session', session), JSON.stringify({ ...legacy, hasPassword: true }), seal(1, 8, 'proxy', auth));
  acquired = true;
  fake.status.mockResolvedValue('stopped');
  fake.check.mockResolvedValue(45);
  fake.broker.mockResolvedValue({ disconnected: true });
  /** Выполняем запросы Drizzle, заменяя блокировки PostgreSQL и преобразуя параметры драйвера. */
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

it('сохраняет старое подключение и выдаёт только публичные данные обоих прокси', async () => {
  const proxies = await add(1, 8, next);
  expect(proxies).toHaveLength(2);
  expect(proxies).toContainEqual({ ...legacy, id: expect.any(String), active: true, hasPassword: true });
  expect(proxies).toContainEqual({ type: next.type, host: next.host, port: next.port,
    id: expect.any(String), active: false, hasPassword: true });
  expect(await list(1, 8)).toEqual(proxies);
  expect(await read(1, 8)).toEqual({ session, proxy: { ...legacy, ...auth } });
  expect(JSON.stringify(memory.prepare('SELECT * FROM project_telegram_accounts').all())).not.toMatch(/-user|-password/);
  expect(fake.broker).not.toHaveBeenCalled();
});

it('защищает активную запись, отклоняет дубликаты и удаляет резервный прокси', async () => {
  const proxies = await add(1, 8, next);
  await expect(add(1, 8, next)).rejects.toThrow();
  await expect(remove(1, 8, proxies.find(p => p.active)!.id)).rejects.toThrow();
  await remove(1, 8, proxies.find(p => !p.active)!.id);
  expect(await list(1, 8)).toEqual(proxies.filter(p => p.active));
});

it('не меняет аккаунт из другого проекта', async () => {
  const before = await list(1, 8);
  await expect(add(2, 8, next)).rejects.toThrow();
  expect(await list(1, 8)).toEqual(before);
});

it('удаляет только активный прокси при отключении и повторно использует резервный при входе', async () => {
  memory.exec('UPDATE project_telegram_accounts SET session_secret = NULL, session_verified = 0');
  const proxies = await add(1, 8, next);
  await setProxy(1, 8, null);
  expect(await list(1, 8)).toEqual(proxies.filter(p => !p.active));
  expect((await read(1, 8))?.proxy).toBeNull();
  await setProxy(1, 8, next);
  const restored = await list(1, 8);
  expect(restored).toHaveLength(1);
  expect(restored.find(p => p.active)?.id).toBe(proxies.find(p => !p.active)?.id);
  expect((await read(1, 8))?.proxy).toEqual(next);
});

it('переключает прокси в обе стороны без замены сессии и передачи резерва клиенту', async () => {
  const proxies = await add(1, 8, next);
  await select(1, 8, proxies.find(p => !p.active)!.id);
  expect(fake.check).toHaveBeenCalledWith(next);
  expect(fake.broker).toHaveBeenCalledWith('disconnect', { accountId: 8 });
  expect(await read(1, 8)).toEqual({ session, proxy: next });
  await select(1, 8, proxies.find(p => p.active)!.id);
  expect(await read(1, 8)).toEqual({ session, proxy: { ...legacy, ...auth } });
});

/** Переключение сохраняет все связи, в том числе после завершённого переноса. */
it('меняет прокси с двумя остановленными ботами без отвязки', async () => {
  memory.exec("INSERT INTO project_telegram_account_cutovers VALUES (1,1,8,'shared-ready')");
  memory.exec('INSERT INTO project_telegram_account_bots VALUES (1,8,33),(1,8,34)');
  const proxies = await add(1, 8, next);
  await select(1, 8, proxies.find(p => !p.active)!.id);
  expect(fake.status).toHaveBeenCalledTimes(2);
  expect(await read(1, 8)).toEqual({ session, proxy: next });
  expect(memory.prepare('SELECT bot_token_id FROM project_telegram_account_bots WHERE project_id=1 AND account_id=8 ORDER BY bot_token_id').all())
    .toEqual([{ bot_token_id: 33 }, { bot_token_id: 34 }]);
});

/** Список доступен на паузе, но смена маршрута с проверкой туннеля запрещена. */
it('не подключает прокси на паузе', async () => {
  const proxies = await add(1, 8, next);
  memory.exec('UPDATE project_telegram_accounts SET paused = 1');
  await expect(select(1, 8, proxies.find(p => !p.active)!.id)).rejects.toThrow('Возобновите сессию');
  expect(fake.check).not.toHaveBeenCalled();
  expect(fake.broker).not.toHaveBeenCalled();
  expect(await list(1, 8)).toEqual(proxies);
});
it.each(['lock', 'running', 'unknown', 'starting', 'cutover', 'session', 'check', 'broker'])('откатывает смену при отказе (%s)', async reason => {
  const proxies = await add(1, 8, next);
  if (reason === 'lock') acquired = false;
  if (reason === 'session') memory.exec('UPDATE project_telegram_accounts SET session_verified = 0');
  if (['running', 'unknown', 'starting'].includes(reason)) {
    memory.exec('INSERT INTO project_telegram_account_bots VALUES (1,8,33),(1,8,34)');
    fake.status.mockResolvedValueOnce('stopped').mockResolvedValueOnce(reason);
  }
  if (reason === 'cutover') memory.exec("INSERT INTO project_telegram_account_cutovers VALUES (1,1,8,'prepared')");
  if (reason === 'check') fake.check.mockRejectedValueOnce(new Error('нет подключения'));
  if (reason === 'broker') fake.broker.mockRejectedValueOnce(new Error('нет ответа'));
  await expect(select(1, 8, proxies.find(p => !p.active)!.id)).rejects.toThrow();
  if (reason !== 'broker') expect(fake.broker).not.toHaveBeenCalled();
  if (!['check', 'broker'].includes(reason)) expect(fake.check).not.toHaveBeenCalled();
  expect(await list(1, 8)).toEqual(proxies);
  expect(await read(1, 8)).toEqual({ session, proxy: { ...legacy, ...auth } });
});
