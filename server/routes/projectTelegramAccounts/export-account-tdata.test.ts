/** @fileoverview Проверка защищённого экспорта tdata и освобождения блокировки. */
import type { Request, Response } from 'express';
import { beforeEach, expect, it, vi } from 'vitest';
import { exportAccountTdata } from './export-account-tdata';

const mocks = vi.hoisted(() => ({ owner: vi.fn(), read: vi.fn(), export: vi.fn() }));
vi.mock('./personal-account-request', () => ({ personalAccountOwner: mocks.owner }));
vi.mock('../../database/read-own-telegram-field', () => ({ readOwnTelegramField: mocks.read }));
vi.mock('../../bots/project-telegram-accounts/tdata-export', () => ({ exportTdata: mocks.export }));

/** Создаёт ответ Express с наблюдаемыми заголовками и телом. */
function response() {
  const res = { set: vi.fn(), status: vi.fn(), json: vi.fn(), type: vi.fn(), send: vi.fn() };
  Object.values(res).forEach(method => method.mockReturnValue(res));
  return res as unknown as Response;
}
/** Создаёт запрос только с идентификаторами и локальным паролем. */
function request(body: unknown = {}): Request {
  /** Обработчику достаточно параметров маршрута и тела запроса. */
  const fixture: Pick<Request, 'params' | 'body'> = { params: { projectId: '9', accountId: '12' }, body };
  return fixture as Request;
}
beforeEach(() => { vi.clearAllMocks(); mocks.owner.mockReturnValue(42); mocks.read.mockResolvedValue('синтетика'); });

it('выдаёт бинарный архив и передаёт пароль только модулю экспорта', async () => {
  const archive = Buffer.from('PK');
  mocks.export.mockResolvedValue(archive);
  const res = response();
  await exportAccountTdata(request({ passcode: 'пароль' }), res);
  expect(mocks.read).toHaveBeenCalledWith(9, 12, 42, 'sessionString');
  expect(mocks.export).toHaveBeenCalledWith('синтетика', '42', 'пароль');
  expect(res.set).toHaveBeenCalledWith('Content-Disposition', 'attachment; filename="tdata.zip"');
  expect(res.type).toHaveBeenCalledWith('application/zip');
  expect(res.send).toHaveBeenCalledWith(archive);
});

it('не читает сессию без личного входа', async () => {
  mocks.owner.mockReturnValue(undefined);
  const res = response();
  await exportAccountTdata(request(), res);
  expect(res.status).toHaveBeenCalledWith(403);
  expect(mocks.read).not.toHaveBeenCalled();
});

it('проверяет пароль и доступность сессии', async () => {
  const invalid = response();
  await exportAccountTdata(request({ passcode: 'x'.repeat(257) }), invalid);
  expect(invalid.status).toHaveBeenCalledWith(400);
  mocks.read.mockResolvedValue(undefined);
  const denied = response();
  await exportAccountTdata(request(), denied);
  expect(denied.status).toHaveBeenCalledWith(403);
  expect(mocks.export).not.toHaveBeenCalled();
});

it('освобождает блокировку после ошибки и не раскрывает её содержимое', async () => {
  mocks.export.mockRejectedValueOnce(new Error('секрет')).mockResolvedValueOnce(Buffer.from('PK'));
  const failed = response();
  await exportAccountTdata(request(), failed);
  expect(failed.status).toHaveBeenCalledWith(500);
  expect(failed.json).toHaveBeenCalledWith({ message: 'Не удалось создать архив tdata' });
  const success = response();
  await exportAccountTdata(request(), success);
  expect(success.send).toHaveBeenCalled();
});
