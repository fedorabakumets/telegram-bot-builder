/** @fileoverview Проверка личной выдачи списка сеансов без ключей и управления авторизациями. */
import type { Request, Response } from 'express';
import { beforeEach, expect, it, vi } from 'vitest';
import { readAccountAuthorizations } from './account-authorizations';

const mocks = vi.hoisted(() => ({ owner: vi.fn(), read: vi.fn(), broker: vi.fn() }));
vi.mock('./personal-account-request', () => ({ personalAccountOwner: mocks.owner }));
vi.mock('../../database/can-manage-telegram-account', () => ({ canManageTelegramAccount: mocks.read }));
vi.mock('../../bots/project-telegram-broker-client', async original => ({
  ...await original<typeof import('../../bots/project-telegram-broker-client')>(), callProjectTelegramBroker: mocks.broker,
}));

/** Создаёт наблюдаемый ответ Express. */
function response() {
  const res = { set: vi.fn(), status: vi.fn(), json: vi.fn() };
  Object.values(res).forEach(method => method.mockReturnValue(res));
  return res as unknown as Response;
}
/** Создаёт только параметры защищённой карточки и тело запроса. */
function request(body: unknown = {}): Request {
  /** Обработчику достаточно параметров маршрута и тела запроса. */
  const fixture: Pick<Request, 'params' | 'body'> = { params: { projectId: '9', accountId: '12' }, body };
  return fixture as Request;
}
const device = { id: null, current: true, device: 'PC', app: 'Приложение', platform: 'Windows', country: 'Estonia',
  region: '', ip: null, createdAt: null, lastActiveAt: null };
const result = { state: 'active', sessions: [device], total: 1, checkedAt: '2026-12-13T00:00:00Z', source: 'telegram' };
beforeEach(() => {
  vi.clearAllMocks(); mocks.owner.mockReturnValue(42); mocks.read.mockResolvedValue('синтетика'); mocks.broker.mockResolvedValue(result);
});

it('выдаёт метаданные с пустым IP без передачи секретов брокеру', async () => {
  const res = response();
  await readAccountAuthorizations(request({ refresh: true }), res);
  expect(mocks.broker).toHaveBeenCalledWith('authorizations', { accountId: 12, refresh: true });
  expect(res.json).toHaveBeenCalledWith(result);
  expect(res.set).toHaveBeenCalledWith('Cache-Control', 'private, no-store');
});

it('отказывает без личного входа и без принадлежности подтверждённой сессии', async () => {
  mocks.owner.mockReturnValue(undefined);
  const anonymous = response();
  await readAccountAuthorizations(request(), anonymous);
  expect(anonymous.status).toHaveBeenCalledWith(403);
  expect(mocks.read).not.toHaveBeenCalled();
  mocks.owner.mockReturnValue(42); mocks.read.mockResolvedValue(undefined);
  const other = response();
  await readAccountAuthorizations(request(), other);
  expect(other.status).toHaveBeenCalledWith(403);
  expect(mocks.broker).not.toHaveBeenCalled();
});

it('не принимает команды завершения сеансов и секретные поля ответа', async () => {
  const invalid = response();
  await readAccountAuthorizations(request({ terminate: 123 }), invalid);
  expect(invalid.status).toHaveBeenCalledWith(400);
  mocks.broker.mockResolvedValue({ ...result, sessions: [{ ...device, hash: 'не выдавать' }] });
  const leaked = response();
  await readAccountAuthorizations(request(), leaked);
  expect(leaked.status).toHaveBeenCalledWith(502);
  expect(leaked.json).toHaveBeenCalledWith({ message: 'Не удалось получить список сеансов' });
});

it('освобождает карточку после ошибки и не показывает текст исключения', async () => {
  mocks.broker.mockRejectedValueOnce(new Error('секрет')).mockResolvedValueOnce(result);
  const failed = response(); await readAccountAuthorizations(request(), failed);
  expect(failed.status).toHaveBeenCalledWith(500);
  const restored = response(); await readAccountAuthorizations(request(), restored);
  expect(restored.json).toHaveBeenCalledWith(result);
});
