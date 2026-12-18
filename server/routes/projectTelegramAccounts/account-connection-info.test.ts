/** @fileoverview Проверка доступа и безопасного ответа IP текущей Telegram-сессии. */
import type { Request, Response } from 'express';
import { beforeEach, expect, it, vi } from 'vitest';
import { readAccountConnectionInfo } from './account-connection-info';
import { ProjectTelegramBrokerError } from '../../bots/project-telegram-broker-client';

const mocks = vi.hoisted(() => ({ read: vi.fn(), broker: vi.fn() }));
vi.mock('../../database/can-manage-telegram-account', () => ({ canManageTelegramAccount: mocks.read }));
vi.mock('../../bots/project-telegram-broker-client', async original => ({
  ...await original<typeof import('../../bots/project-telegram-broker-client')>(), callProjectTelegramBroker: mocks.broker,
}));
vi.mock('../auth/utils/isSkipAuthEnabled', () => ({ isSkipAuthEnabled: () => false }));

/** Создаёт наблюдаемый ответ без настоящего HTTP-сервера. */
function response() {
  const res = { set: vi.fn(), status: vi.fn(), json: vi.fn() };
  Object.values(res).forEach(method => method.mockReturnValue(res));
  return res as unknown as Response;
}
/** Создаёт запрос личного владельца со страницы своего проекта. */
function request(body: unknown = {}, extra: Record<string, unknown> = {}) {
  return { params: { projectId: '9', accountId: '12' }, body, user: { id: 42 },
    session: { telegramUser: { id: 42 } }, socket: { remoteAddress: '127.0.0.1' },
    get: (name: string) => name === 'host' ? 'localhost:5000' : name === 'sec-fetch-site' ? 'same-origin' : undefined,
    is: () => true, ...extra } as unknown as Request;
}
/** Возвращает минимальный снимок только текущей авторизации. */
function snapshot(ip = '2.26.2.170') {
  return { state: 'active', ip, checkedAt: '2026-12-13T01:00:00Z', source: 'telegram' };
}
beforeEach(() => { vi.clearAllMocks(); mocks.read.mockResolvedValue('синтетическая сессия'); mocks.broker.mockResolvedValue(snapshot()); });

it.each([
  { session: undefined }, { isAdminRequest: true }, { mcpAgentToken: 'синтетический токен' },
  { agentScopes: ['read'] }, { user: { id: 7 } }, { is: () => false }, { get: () => 'cross-site' },
])('не допускает запрос вне личного входа владельца: %j', async extra => {
  const res = response();
  await readAccountConnectionInfo(request({}, extra), res);
  expect(res.status).toHaveBeenCalledWith(403);
  expect(mocks.read).not.toHaveBeenCalled();
  expect(mocks.broker).not.toHaveBeenCalled();
});

it('требует подтверждённую собственную сессию и запрещает кэширование', async () => {
  mocks.read.mockResolvedValue(undefined);
  const res = response();
  await readAccountConnectionInfo(request(), res);
  expect(mocks.read).toHaveBeenCalledWith(9, 12, 42);
  expect(res.status).toHaveBeenCalledWith(403);
  expect(res.set).toHaveBeenCalledWith('Cache-Control', 'private, no-store');
  expect(mocks.broker).not.toHaveBeenCalled();
});

it.each([{ refresh: 'true' }, { refresh: 1 }, { accountId: 99 }, null, []])('проверяет строгое тело запроса: %j', async body => {
  const res = response();
  await readAccountConnectionInfo(request(body), res);
  expect(res.status).toHaveBeenCalledWith(400);
  expect(mocks.broker).not.toHaveBeenCalled();
});

it.each(['2.26.2.170', '2001:4860:4860::8888'])('возвращает только безопасный снимок IP %s', async ip => {
  mocks.broker.mockResolvedValue(snapshot(ip));
  const res = response();
  await readAccountConnectionInfo(request({ refresh: true }), res);
  expect(mocks.broker).toHaveBeenCalledWith('connection-info', { accountId: 12, refresh: true });
  expect(res.json).toHaveBeenCalledWith(snapshot(ip));
  expect(JSON.stringify(vi.mocked(res.json).mock.calls)).not.toContain('синтетическая сессия');
});

it('передаёт обычное чтение без принудительного обновления и без сессии в payload', async () => {
  const res = response();
  mocks.broker.mockResolvedValue({ state: 'inactive', ip: null, checkedAt: null, source: 'telegram' });
  await readAccountConnectionInfo(request(), res);
  expect(mocks.broker).toHaveBeenCalledWith('connection-info', { accountId: 12, refresh: false });
  expect(res.json).toHaveBeenCalledWith({ state: 'inactive', ip: null, checkedAt: null, source: 'telegram' });
});

it.each([
  { ...snapshot(), ip: 'не IP' }, { ...snapshot(), checkedAt: null },
  { ...snapshot(), authorizations: [{ hash: 'чужой секрет' }] },
])('не раскрывает некорректный ответ брокера: %j', async value => {
  mocks.broker.mockResolvedValue(value);
  const res = response();
  await readAccountConnectionInfo(request(), res);
  expect(res.status).toHaveBeenCalledWith(502);
  expect(res.json).toHaveBeenCalledWith({ message: 'Не удалось получить IP подключения' });
});

it.each([['FLOOD_WAIT', 429], ['SESSION_REVOKED', 409], ['BROKER_UNAVAILABLE', 503]] as const)(
  'сохраняет безопасный статус ошибки %s', async (code, status) => {
    mocks.broker.mockRejectedValue(new ProjectTelegramBrokerError(code));
    const res = response();
    await readAccountConnectionInfo(request(), res);
    expect(res.status).toHaveBeenCalledWith(status);
    expect(JSON.stringify(vi.mocked(res.json).mock.calls)).not.toContain('синтетическая сессия');
  });

it('блокирует конкурентное чтение и освобождает карточку после ошибки', async () => {
  let release!: () => void;
  mocks.read.mockImplementationOnce(() => new Promise(resolve => { release = () => resolve('синтетическая сессия'); }));
  mocks.broker.mockRejectedValueOnce(new Error('секрет исключения')).mockResolvedValueOnce(snapshot());
  const first = response(), concurrent = response();
  const pending = readAccountConnectionInfo(request(), first);
  await Promise.resolve();
  await readAccountConnectionInfo(request(), concurrent);
  expect(concurrent.status).toHaveBeenCalledWith(409);
  release();
  await pending;
  expect(first.status).toHaveBeenCalledWith(500);
  expect(first.json).toHaveBeenCalledWith({ message: 'Не удалось получить IP подключения' });
  const after = response();
  await readAccountConnectionInfo(request(), after);
  expect(after.json).toHaveBeenCalledWith(snapshot());
});
