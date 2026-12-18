/** @fileoverview Проверка подтверждения и личного доступа при отзыве авторизаций Telegram. */
import type { Request, Response } from 'express';
import { beforeEach, expect, it, vi } from 'vitest';
import { revokeAccountAuthorizations } from './revoke-account-authorizations';
import { ProjectTelegramBrokerError } from '../../bots/project-telegram-broker-client';

const mocks = vi.hoisted(() => ({ owner: vi.fn(), read: vi.fn(), broker: vi.fn() }));
vi.mock('./personal-account-request', () => ({ personalAccountOwner: mocks.owner }));
vi.mock('../../database/can-manage-telegram-account', () => ({ canManageTelegramAccount: mocks.read }));
vi.mock('../../bots/project-telegram-broker-client', async original => ({
  ...await original<typeof import('../../bots/project-telegram-broker-client')>(), callProjectTelegramBroker: mocks.broker,
}));
/** Создаёт ответ Express без настоящего сервера и побочных эффектов. */
function response() {
  const res = { set: vi.fn(), status: vi.fn(), json: vi.fn() };
  Object.values(res).forEach(method => method.mockReturnValue(res));
  return res as unknown as Response;
}
/** Создаёт синтетический запрос к существующей карточке. */
function request(body: unknown): Request {
  /** Обработчику достаточно параметров маршрута и тела запроса. */
  const fixture: Pick<Request, 'params' | 'body'> = { params: { projectId: '9', accountId: '12' }, body };
  return fixture as Request;
}
beforeEach(() => {
  vi.clearAllMocks(); mocks.owner.mockReturnValue(42); mocks.read.mockResolvedValue('синтетика');
  mocks.broker.mockResolvedValue({ success: true });
});

it.each([{ scope: 'all' }, { scope: 'all', confirm: false }, { scope: 'one', confirm: true, sessionId: '0' },
  { scope: 'all', confirm: true, sessionId: 'a'.repeat(64) }])('отклоняет запрос без однозначного подтверждения: %j', async body => {
  const res = response(); await revokeAccountAuthorizations(request(body), res);
  expect(res.status).toHaveBeenCalledWith(400);
  expect(mocks.broker).not.toHaveBeenCalled();
});

it('требует личный вход и принадлежность сессии', async () => {
  mocks.owner.mockReturnValue(undefined);
  const denied = response(); await revokeAccountAuthorizations(request({ scope: 'all', confirm: true }), denied);
  expect(denied.status).toHaveBeenCalledWith(403);
  mocks.owner.mockReturnValue(42); mocks.read.mockResolvedValue(undefined);
  const other = response(); await revokeAccountAuthorizations(request({ scope: 'all', confirm: true }), other);
  expect(other.status).toHaveBeenCalledWith(403);
  expect(mocks.broker).not.toHaveBeenCalled();
});

it('передаёт ровно одно подтверждённое действие без секретов подключения', async () => {
  const body = { scope: 'one', confirm: true, sessionId: 'a'.repeat(64) };
  const res = response(); await revokeAccountAuthorizations(request(body), res);
  expect(mocks.broker).toHaveBeenCalledWith('revoke-authorizations', { accountId: 12, ...body });
  expect(res.json).toHaveBeenCalledWith({ success: true });
  expect(res.set).toHaveBeenCalledWith('Cache-Control', 'private, no-store');
});

it('показывает ограничение Telegram и освобождает карточку после ошибки', async () => {
  mocks.broker.mockRejectedValueOnce(new ProjectTelegramBrokerError('FRESH_RESET_AUTHORISATION_FORBIDDEN'));
  const failed = response(); await revokeAccountAuthorizations(request({ scope: 'all', confirm: true }), failed);
  expect(failed.status).toHaveBeenCalledWith(409);
  expect(failed.json).toHaveBeenCalledWith({ message: expect.stringContaining('24 часа') });
  const again = response(); await revokeAccountAuthorizations(request({ scope: 'all', confirm: true }), again);
  expect(again.json).toHaveBeenCalledWith({ success: true });
});
