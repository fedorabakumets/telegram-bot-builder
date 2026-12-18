/** @fileoverview Проверяет границы доступа и строгую валидацию маршрутов Telegram-аккаунтов. */
import { once } from 'node:events';
import type { AddressInfo } from 'node:net';
import express from 'express';
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { checkAccountDisconnection } from './check-account-disconnection';
import { checkAccountPause } from './check-account-pause';

const mocks = vi.hoisted(() => ({
  pause: vi.fn(), disconnect: vi.fn(), broker: vi.fn(), cancelPhone: vi.fn(), readField: vi.fn(),
  /** Имитирует запрет изменений для аккаунта с активными ботами. */
  Busy: class TelegramAccountBotsBusyError extends Error {},
  getBotProject: vi.fn(async () => ({ ownerId: 100 })),
  hasProjectAccess: vi.fn(async (_project: number, actor: number) => actor === 100 || actor === 200),
  listAccounts: vi.fn(async () => [{ id: 12, name: 'Аккаунт', botIds: [5] }]),
  setBots: vi.fn(async () => ({ id: 12, botIds: [5] })),
}));
vi.mock('../../database/set-telegram-account-paused', () => ({ setTelegramAccountPaused: mocks.pause }));
vi.mock('../../database/ensure-account-bots-stopped', () => ({ TelegramAccountBotsBusyError: mocks.Busy }));
vi.mock('../../database/disconnect-project-telegram-account', () => ({
  disconnectProjectTelegramAccount: mocks.disconnect, TelegramAccountBotsBusyError: mocks.Busy,
}));
vi.mock('../../bots/project-telegram-accounts/phone-auth', () => ({ cancelProjectTelegramPhoneAuth: mocks.cancelPhone }));
vi.mock('../../bots/project-telegram-broker-client', async importOriginal => ({
  ...await importOriginal<typeof import('../../bots/project-telegram-broker-client')>(), callProjectTelegramBroker: mocks.broker,
}));
vi.mock('../../database/read-project-telegram-field', () => ({ readProjectTelegramField: mocks.readField }));
vi.mock('../../database/read-project-proxy-field', () => ({ readProjectProxyField: vi.fn() }));
vi.mock('../auth/utils/isSkipAuthEnabled', () => ({ isSkipAuthEnabled: () => false }));
vi.mock('../../storages/storage', () => ({ storage: mocks }));
vi.mock('../../telegram/auth-middleware', () => ({
  getOwnerIdFromRequest: (request: express.Request) => Number(request.get('x-test-actor')) || null,
}));
vi.mock('../../database/project-telegram-accounts-store', () => ({
  listProjectTelegramAccounts: mocks.listAccounts,
  setProjectTelegramAccountBots: mocks.setBots,
  createProjectTelegramAccount: vi.fn(), deleteProjectTelegramAccount: vi.fn(), setProjectTelegramAccountProxy: vi.fn(),
  /** Ошибки хранилища должны отличаться от сетевых исключений. */
  InvalidProjectTelegramAccountBotsError: class extends Error {},
  ProjectTelegramAccountCutoverActiveError: class extends Error {},
  ProjectTelegramAccountUnavailableForEditError: class extends Error {},
  ProjectTelegramAccountAuthorizationRequiredError: class extends Error {},
  ProjectTelegramAccountBindingLockedError: class extends Error {},
}));
vi.mock('./register-legacy-migration-preview', () => ({ registerLegacyTelegramMigrationPreview: vi.fn() }));
vi.mock('./register-legacy-migration-cutover', () => ({ registerLegacyTelegramMigrationCutover: vi.fn() }));
vi.mock('./project-telegram-account-connection-routes', () => ({ registerProjectTelegramAccountConnectionRoutes: vi.fn() }));
/** Список прокси и его защита проверяются отдельно через настоящий HTTP-маршрут. */
vi.mock('./account-proxy-library-routes', () => ({ registerAccountProxyLibrary: vi.fn() }));

import { registerProjectTelegramAccountsRoutes } from './project-telegram-accounts-routes';

describe('публичное API Telegram-аккаунтов', () => {
  const app = express();
  app.use(express.json());
  /** Имитирует личный вход независимо от прав участника тестового проекта. */
  app.use((req, _res, next) => {
    if (req.get('x-test-admin')) req.isAdminRequest = true;
    if (req.get('x-test-agent')) req.mcpAgentToken = 'test';
    const id = Number(req.get('x-test-session'));
    if (id) {
      req.user = { id } as NonNullable<typeof req.user>;
      Object.assign(req, { session: { telegramUser: req.user } });
    }
    next();
  });
  registerProjectTelegramAccountsRoutes(app);
  let server: ReturnType<typeof app.listen>;
  let base: string;

  beforeAll(async () => {
    server = app.listen(0, '127.0.0.1');
    await once(server, 'listening');
    base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  });
  afterAll(() => new Promise<void>((resolve, reject) => {
    server.close(error => error ? reject(error) : resolve());
  }));
  afterEach(() => { vi.unstubAllEnvs(); vi.clearAllMocks(); });
  checkAccountDisconnection(() => base, mocks);
  checkAccountPause(() => base, mocks);
  /** Проверяет границы выдачи одного значения без настоящих данных Telegram. */
  it('требует личную сессию владельца и обращение со страницы проекта', async () => {
    vi.stubEnv('PROJECT_TELEGRAM_ACCOUNTS_ENABLED', '1');
    const reveal = (actor: string, session: string, site = 'same-origin', field = 'apiHash') =>
      fetch(base + '/api/projects/9/telegram-accounts/12/reveal', {
        method: 'POST', body: JSON.stringify({ field }),
        headers: { 'content-type': 'application/json', 'x-test-actor': actor, 'x-test-session': session,
          'sec-fetch-site': site },
      });
    expect((await reveal('200', '200')).status).toBe(403);
    expect((await reveal('100', '')).status).toBe(403);
    expect((await reveal('100', '100', 'cross-site')).status).toBe(403);
    expect((await reveal('100', '100', 'same-origin', 'credentials')).status).toBe(400);
    expect(mocks.readField).not.toHaveBeenCalled();
    mocks.readField.mockResolvedValueOnce('пример');
    const result = await reveal('100', '100');
    expect(result.headers.get('cache-control')).toContain('no-store');
    expect(await result.json()).toEqual({ value: 'пример' });
    expect(mocks.readField).toHaveBeenCalledWith(9, 12, 100, 'apiHash');
    expect((await reveal('100', '100')).status).toBe(403);
  });

  /**
   * Обращается к локальному обработчику с выбранной тестовой личностью.
   * @param actor - Идентификатор тестового пользователя.
   * @param suffix - Путь ресурса или пустая строка для списка.
   * @param body - Данные PUT-запроса, если нужны.
   * @returns Ответ заблокированного или разрешённого маршрута.
   */
  function request(actor: number, suffix = '', body?: unknown) {
    return fetch(`${base}/api/projects/9/telegram-accounts${suffix}`, {
      method: body ? 'PUT' : 'GET', headers: { 'content-type': 'application/json', 'x-test-actor': String(actor) },
      body: body ? JSON.stringify(body) : undefined,
    });
  }

  it('выдаёт однозначный признак выключенной функции без чтения карточек', async () => {
    vi.stubEnv('PROJECT_TELEGRAM_ACCOUNTS_ENABLED', '0');
    const response = await request(100);
    expect(response.status).toBe(404);
    expect(await response.json()).toMatchObject({ code: 'PROJECT_TELEGRAM_ACCOUNTS_DISABLED' });
    expect(mocks.listAccounts).not.toHaveBeenCalled();
  });

  it('позволяет коллаборатору читать список, но запрещает менять привязку', async () => {
    vi.stubEnv('PROJECT_TELEGRAM_ACCOUNTS_ENABLED', '1');
    const list = await request(200);
    expect(list.headers.get('cache-control')).toBe('no-store');
    expect(await list.json()).toMatchObject({ canManage: false, accounts: [{ id: 12 }] });
    expect((await request(200, '/12/bots', { botIds: [5] })).status).toBe(403);
    expect(mocks.setBots).not.toHaveBeenCalled();
  });

  it('не раскрывает список пользователю без доступа к проекту', async () => {
    vi.stubEnv('PROJECT_TELEGRAM_ACCOUNTS_ENABLED', '1');
    expect((await request(999)).status).toBe(403);
    expect(mocks.listAccounts).not.toHaveBeenCalled();
  });

  it('передаёт хранилищу только проверенные идентификаторы внутри проекта', async () => {
    vi.stubEnv('PROJECT_TELEGRAM_ACCOUNTS_ENABLED', '1');
    expect((await request(100, '/12extra/bots', { botIds: [5] })).status).toBe(400);
    expect((await request(100, '/12/bots', { botIds: [-5] })).status).toBe(400);
    expect(mocks.setBots).not.toHaveBeenCalled();
    expect((await request(100, '/12/bots', { botIds: [5, 5] })).status).toBe(200);
    expect(mocks.setBots).toHaveBeenCalledWith(9, 12, [5]);
  });
});
