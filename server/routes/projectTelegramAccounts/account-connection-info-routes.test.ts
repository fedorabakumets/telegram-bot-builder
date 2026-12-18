/** @fileoverview Проверка регистрации IP-маршрута с доступом владельца и ограничением частоты. */
import { once } from 'node:events';
import type { AddressInfo } from 'node:net';
import express from 'express';
import { afterEach, expect, it, vi } from 'vitest';
import { registerProjectTelegramAccountConnectionRoutes } from './project-telegram-account-connection-routes';

/** Наблюдаем вызовы хранилища отдельно от операций Telegram. */
const mocks = vi.hoisted(() => ({ handler: vi.fn(), account: vi.fn(), secrets: vi.fn(), session: vi.fn() }));
vi.mock('./account-connection-info', () => ({ readAccountConnectionInfo: mocks.handler }));
vi.mock('./account-authorizations', () => ({ readAccountAuthorizations: mocks.handler }));
vi.mock('./revoke-account-authorizations', () => ({ revokeAccountAuthorizations: mocks.handler }));
vi.mock('./export-account-tdata', () => ({ exportAccountTdata: vi.fn() }));
vi.mock('../../bots/project-telegram-accounts/phone-auth', () => ({
  continueProjectTelegramPhoneAuth: vi.fn(), startProjectTelegramPhoneAuth: vi.fn(),
}));
vi.mock('../../bots/project-telegram-accounts/proxy', () => ({ normalizeProjectTelegramProxy: vi.fn(), resolveProjectTelegramProxy: vi.fn() }));
vi.mock('../../bots/project-telegram-accounts/session-import', () => ({ readProjectTelegramSessionImport: vi.fn() }));
vi.mock('../../bots/project-telegram-accounts/verify-import', () => ({ verifyImportedProjectTelegramSession: vi.fn() }));
vi.mock('../../database/project-telegram-accounts-store', () => ({
  getProjectTelegramAccount: mocks.account, getProjectTelegramAccountSecrets: mocks.secrets, setProjectTelegramAccountSession: mocks.session,
  /** Ошибки соседних обработчиков не должны требовать подключения к БД. */
  DuplicateProjectTelegramSessionError: class extends Error {}, ProjectTelegramSessionReplacementError: class extends Error {},
}));
vi.mock('../../telegram/auth-middleware', () => ({ getOwnerIdFromRequest: () => 42 }));

afterEach(() => { vi.clearAllMocks(); });

/** Поднимает настоящий Express с предварительными проверками проекта и владельца. */
async function fixture(operation = 'connection-info') {
  const app = express();
  app.use(express.json());
  registerProjectTelegramAccountConnectionRoutes(app, (req, res, next) => {
    if (req.get('x-test-access') === 'denied') res.status(404).json({ message: 'Функция отключена' });
    else next();
  }, (req, res, next) => {
    if (req.get('x-test-manager') === 'denied') res.status(403).json({ message: 'Нужен владелец' });
    else next();
  });
  const server = app.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const url = `http://127.0.0.1:${(server.address() as AddressInfo).port}/api/projects/9/telegram-accounts/12/${operation}`;
  /** Отправляет только синтетический запрос без настоящей Telegram-сессии. */
  const send = (headers: Record<string, string> = {}) => fetch(url, {
    method: 'POST', headers: { 'content-type': 'application/json', ...headers }, body: '{}',
  });
  /** Закрывает сервер после завершения конкретного теста. */
  const close = () => new Promise<void>((resolve, reject) => server.close(error => error ? reject(error) : resolve()));
  return { send, close };
}

/** Проверяем защиту даже при запросе из вкладки с устаревшей карточкой. */
it.each(['profile', 'auth/send-code', 'auth/sign-in', 'auth/sign-in-2fa', 'import', 'auth/verify', 'proxy/test'])(
  'на паузе отклоняет %s до чтения и записи секретов', async operation => {
    mocks.account.mockResolvedValueOnce({ status: 'connected', paused: true });
    const app = await fixture(operation);
    try {
      const result = await app.send();
      expect(result.status).toBe(409);
      expect(await result.json()).toMatchObject({ ok: false, message: expect.stringContaining('на паузе') });
      expect(mocks.account).toHaveBeenCalledWith(9, 12);
      expect(mocks.secrets).not.toHaveBeenCalled();
      expect(mocks.session).not.toHaveBeenCalled();
    } finally { await app.close(); }
  },
);

it('передаёт IP-запрос через проверки доступности функции и владельца', async () => {
  mocks.handler.mockImplementation((_req, res) => res.json({ state: 'inactive', ip: null }));
  const app = await fixture();
  try {
    expect((await app.send({ 'x-test-access': 'denied' })).status).toBe(404);
    expect((await app.send({ 'x-test-manager': 'denied' })).status).toBe(403);
    expect(mocks.handler).not.toHaveBeenCalled();
    const accepted = await app.send();
    expect(accepted.status).toBe(200);
    expect(await accepted.json()).toEqual({ state: 'inactive', ip: null });
    expect(mocks.handler).toHaveBeenCalledOnce();
  } finally { await app.close(); }
});

it('защищает список сеансов теми же предварительными проверками', async () => {
  mocks.handler.mockImplementation((_req, res) => res.json({ state: 'inactive', sessions: [] }));
  const app = await fixture('authorizations');
  try {
    expect((await app.send({ 'x-test-access': 'denied' })).status).toBe(404);
    expect((await app.send({ 'x-test-manager': 'denied' })).status).toBe(403);
    expect(mocks.handler).not.toHaveBeenCalled();
    expect((await app.send()).status).toBe(200);
    expect(mocks.handler).toHaveBeenCalledOnce();
  } finally { await app.close(); }
});

it('применяет к IP-маршруту общий лимит десять запросов в минуту', async () => {
  mocks.handler.mockImplementation((_req, res) => res.json({ state: 'inactive', ip: null }));
  const app = await fixture();
  try {
    for (let index = 0; index < 10; index += 1) expect((await app.send()).status).toBe(200);
    const limited = await app.send();
    expect(limited.status).toBe(429);
    expect(await limited.json()).toEqual({ ok: false, message: 'Подождите минуту перед повторной попыткой' });
    expect(mocks.handler).toHaveBeenCalledTimes(10);
  } finally { await app.close(); }
});

/** Сохранение телефона изолировано от проверок маршрутов. */
vi.mock('../../database/save-telegram-profile-phone', () => ({ saveTelegramProfilePhone: vi.fn() }));

/** Проверка SpamBot не отправляет сообщения в тестах регистрации маршрутов. */
vi.mock('./check-account-spam', () => ({ checkAccountSpam: vi.fn() }));

/** Проверка сети изолирована от тестов регистрации маршрутов. */
vi.mock('./check-proxy-connection', () => ({ checkProxyConnection: vi.fn() }));
