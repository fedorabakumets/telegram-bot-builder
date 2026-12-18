/** @fileoverview Проверка личной выдачи одного реквизита прокси без передачи строки сессии. */
import type { Request, Response } from 'express';
import { beforeEach, expect, it, vi } from 'vitest';
import { revealAccountField } from './reveal-account-field';

const mocks = vi.hoisted(() => ({ owner: vi.fn(), proxy: vi.fn(), session: vi.fn() }));
vi.mock('./personal-account-request', () => ({ personalAccountOwner: mocks.owner }));
vi.mock('../../database/read-project-proxy-field', () => ({ readProjectProxyField: mocks.proxy }));
vi.mock('../../database/read-project-telegram-field', () => ({ readProjectTelegramField: mocks.session }));
beforeEach(() => { vi.clearAllMocks(); mocks.owner.mockReturnValue(42); mocks.proxy.mockResolvedValue('пример'); });

/** Создаёт ответ без настоящей сети. @returns Наблюдаемый ответ Express. */
function response() {
  const res = { set: vi.fn(), status: vi.fn(), type: vi.fn(), end: vi.fn(), json: vi.fn() };
  Object.values(res).forEach(method => method.mockReturnValue(res));
  return res as unknown as Response;
}
/** Создаёт запрос одного поля. @param field - Поле прокси. @returns Запрос Express. */
function request(field = 'proxyPassword'): Request {
  /** Обработчику достаточно параметров маршрута и тела запроса. */
  const fixture: Pick<Request, 'params' | 'body'> = { params: { projectId: '9', accountId: '12' }, body: { field } };
  return fixture as Request;
}

it.each(['proxyUsername', 'proxyPassword'])('выдаёт только выбранное поле %s владельцу проекта без кеширования', async field => {
  const res = response(); await revealAccountField(request(field), res);
  expect(mocks.proxy).toHaveBeenCalledWith(9, 12, 42, field);
  expect(mocks.session).not.toHaveBeenCalled();
  expect(res.end).toHaveBeenCalledWith(JSON.stringify({ value: 'пример' }));
  expect(res.set).toHaveBeenCalledWith('Cache-Control', 'private, no-store');
});

it('не раскрывает реквизиты без личного входа или принадлежности проекту', async () => {
  mocks.owner.mockReturnValue(undefined);
  const anonymous = response(); await revealAccountField(request(), anonymous);
  expect(anonymous.status).toHaveBeenCalledWith(403); expect(mocks.proxy).not.toHaveBeenCalled();
  mocks.owner.mockReturnValue(42); mocks.proxy.mockResolvedValue(undefined);
  const denied = response(); await revealAccountField(request(), denied);
  expect(denied.status).toHaveBeenCalledWith(403);
});

/** Подключённый аккаунт может иметь другой Telegram ID, чем владелец проекта. */
it.each(['apiId', 'apiHash', 'sessionString'])('читает поле %s через проверку принадлежности проекту', async field => {
  mocks.session.mockResolvedValue('вымышленное значение');
  const res = response(); await revealAccountField(request(field), res);
  expect(mocks.session).toHaveBeenCalledWith(9, 12, 42, field);
  expect(mocks.proxy).not.toHaveBeenCalled();
  expect(res.end).toHaveBeenCalledWith(JSON.stringify({ value: 'вымышленное значение' }));
});
