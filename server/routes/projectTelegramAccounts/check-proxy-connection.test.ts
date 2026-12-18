/** @fileoverview Проверка доступа и отсутствия секретов в результате диагностики прокси. */
import type { Request, Response } from 'express';
import { beforeEach, expect, it, vi } from 'vitest';
import { checkProxyConnection } from './check-proxy-connection';
import { reserveAccountOperation } from './account-operation';
const mocks = vi.hoisted(() => ({ owner: vi.fn(), access: vi.fn(), secrets: vi.fn(), test: vi.fn() }));
vi.mock('./personal-account-request', () => ({ personalAccountOwner: mocks.owner }));
vi.mock('../../database/can-manage-telegram-account', () => ({ canManageTelegramAccount: mocks.access }));
vi.mock('../../database/project-telegram-accounts-store', () => ({ getProjectTelegramAccountSecrets: mocks.secrets }));
vi.mock('../../bots/project-telegram-accounts/test-proxy-connection', () => ({ testProxyConnection: mocks.test }));
beforeEach(() => {
  vi.clearAllMocks(); mocks.owner.mockReturnValue(42); mocks.access.mockResolvedValue(true);
  mocks.secrets.mockResolvedValue({ proxy: { host: 'proxy.example.org', password: 'синтетика' } }); mocks.test.mockResolvedValue(150);
});
/** Создаёт запрос диагностики. @param body - Тело запроса. @returns Запрос Express. */
function request(body: unknown = {}): Request {
  /** Обработчику достаточно параметров маршрута и тела запроса. */
  const fixture: Pick<Request, 'params' | 'body'> = { params: { projectId: '9', accountId: '12' }, body };
  return fixture as Request;
}
/** Создаёт ответ без сети. @returns Наблюдаемый ответ Express. */
function response() {
  const res = { set: vi.fn(), status: vi.fn(), json: vi.fn() }; Object.values(res).forEach(fn => fn.mockReturnValue(res));
  return res as unknown as Response;
}
it('проверяет сохранённый прокси и не возвращает реквизиты', async () => {
  const res = response(); await checkProxyConnection(request(), res);
  expect(mocks.test).toHaveBeenCalledWith({ host: 'proxy.example.org', password: 'синтетика' });
  expect(res.json).toHaveBeenCalledWith(expect.objectContaining({ success: true, durationMs: 150 }));
  expect(JSON.stringify(vi.mocked(res.json).mock.calls)).not.toContain('синтетика');
});
it('не принимает произвольный адрес и отказывает без личного доступа', async () => {
  const bad = response(); await checkProxyConnection(request({ host: '127.0.0.1' }), bad); expect(bad.status).toHaveBeenCalledWith(400);
  mocks.owner.mockReturnValue(undefined);
  const anonymous = response(); await checkProxyConnection(request(), anonymous); expect(anonymous.status).toHaveBeenCalledWith(403);
  mocks.owner.mockReturnValue(42); mocks.access.mockResolvedValue(false);
  const denied = response(); await checkProxyConnection(request(), denied); expect(denied.status).toHaveBeenCalledWith(403);
  expect(mocks.test).not.toHaveBeenCalled();
});
/** Проверка соединения должна ждать окончания изменения состояния сессии. */
it('не открывает туннель, пока другая операция ставит аккаунт на паузу', async () => {
  const release = reserveAccountOperation(9, 12, response());
  expect(release).toBeDefined();
  try {
    const res = response();
    await checkProxyConnection(request(), res);
    expect(res.status).toHaveBeenCalledWith(409);
    expect(mocks.access).not.toHaveBeenCalled();
    expect(mocks.test).not.toHaveBeenCalled();
  } finally { release?.(); }
});
it('показывает безопасную ошибку вместо текста исключения', async () => {
  mocks.test.mockRejectedValue(new Error('не выдавать пароль'));
  const res = response(); await checkProxyConnection(request(), res);
  expect(res.status).toHaveBeenCalledWith(502);
  expect(JSON.stringify(vi.mocked(res.json).mock.calls)).not.toContain('не выдавать пароль');
});
