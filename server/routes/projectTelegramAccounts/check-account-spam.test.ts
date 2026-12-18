/** @fileoverview Проверка доступа, свежести ответа SpamBot и защиты от повторной отправки. */
import type { Request, Response } from 'express';
import { beforeEach, expect, it, vi } from 'vitest';
import { checkAccountSpam } from './check-account-spam';
const mocks = vi.hoisted(() => ({ owner: vi.fn(), access: vi.fn(), secrets: vi.fn(), broker: vi.fn() }));
vi.mock('./personal-account-request', () => ({ personalAccountOwner: mocks.owner }));
vi.mock('../../database/can-manage-telegram-account', () => ({ canManageTelegramAccount: mocks.access }));
vi.mock('../../database/project-telegram-accounts-store', () => ({ getProjectTelegramAccountSecrets: mocks.secrets }));
vi.mock('../../bots/project-telegram-broker-client', async original => ({
  ...await original<typeof import('../../bots/project-telegram-broker-client')>(), callProjectTelegramBroker: mocks.broker,
}));
beforeEach(() => {
  vi.clearAllMocks(); mocks.owner.mockReturnValue(42); mocks.access.mockResolvedValue(true);
  mocks.secrets.mockResolvedValue({ session: { apiId: '123', apiHash: 'вымышленный', sessionString: 'синтетика' }, proxy: { host: 'proxy.example.org' } });
  mocks.broker.mockResolvedValue({ id: 10, responses: [{ id: 11, sender_id: 178220800, out: false,
    text: 'Ваш аккаунт свободен от каких-либо ограничений.' }] });
});
/** Создаёт синтетический запрос. @param id - Изолированный аккаунт. @param body - Тело запроса. @returns Запрос Express. */
function request(id: number, body: unknown = {}): Request {
  /** Обработчику достаточно параметров маршрута и тела запроса. */
  const fixture: Pick<Request, 'params' | 'body'> = { params: { projectId: '9', accountId: String(id) }, body };
  return fixture as Request;
}
/** Создаёт наблюдаемый ответ без сети. @returns Ответ Express. */
function response() {
  const res = { set: vi.fn(), status: vi.fn(), json: vi.fn() }; Object.values(res).forEach(fn => fn.mockReturnValue(res));
  return res as unknown as Response;
}
it('передаёт только /start в официальный бот через сохранённый прокси и не повторяет проверку', async () => {
  const res = response(); await checkAccountSpam(request(101), res);
  expect(mocks.broker).toHaveBeenCalledWith('execute', expect.objectContaining({ proxy: { host: 'proxy.example.org' },
    args: { target: 'SpamBot', text: '/start', parse_mode: null, link_preview: false, wait_seconds: 12 } }));
  expect(res.json).toHaveBeenCalledWith(expect.objectContaining({ status: 'clear', source: 'SpamBot' }));
  const repeat = response(); await checkAccountSpam(request(101), repeat);
  expect(repeat.status).toHaveBeenCalledWith(429); expect(mocks.broker).toHaveBeenCalledTimes(1);
});
it('не отправляет сообщения без личного доступа или с произвольной командой', async () => {
  mocks.owner.mockReturnValue(undefined);
  const denied = response(); await checkAccountSpam(request(102), denied); expect(denied.status).toHaveBeenCalledWith(403);
  mocks.owner.mockReturnValue(42);
  const invalid = response(); await checkAccountSpam(request(102, { text: 'другое' }), invalid); expect(invalid.status).toHaveBeenCalledWith(400);
  mocks.access.mockResolvedValue(false);
  const other = response(); await checkAccountSpam(request(102), other); expect(other.status).toHaveBeenCalledWith(403);
  expect(mocks.broker).not.toHaveBeenCalled();
});
it('не считает старый ответ или отсутствие ответа успешной проверкой', async () => {
  mocks.broker.mockResolvedValue({ id: 10, responses: [{ id: 9, sender_id: 178220800, out: false, text: 'старый' }] });
  const res = response(); await checkAccountSpam(request(103), res); expect(res.status).toHaveBeenCalledWith(504);
});
/** Проверяем испанское подтверждение и похожий ответ без отрицания. */
it.each([
  [105, 'Buenas noticias, no existen limitaciones aplicadas a tu cuenta actualmente. ¡Eres libre!', 'clear'],
  [106, 'Buenas noticias, existen limitaciones aplicadas a tu cuenta actualmente.', 'review'],
] as const)('распознаёт испанский ответ для аккаунта %i', async (id, text, status) => {
  mocks.broker.mockResolvedValue({ id: 10, responses: [{ id: 11, sender_id: 178220800, out: false, text }] });
  const res = response();
  await checkAccountSpam(request(id), res);
  expect(res.json).toHaveBeenCalledWith(expect.objectContaining({ status, text }));
});
it('показывает неизвестный ответ без ложного заключения об отсутствии ограничений', async () => {
  mocks.broker.mockResolvedValue({ id: 10, responses: [{ id: 11, sender_id: 178220800, out: false, text: 'Дополнительная информация' }] });
  const res = response(); await checkAccountSpam(request(104), res);
  expect(res.json).toHaveBeenCalledWith(expect.objectContaining({ status: 'review', text: 'Дополнительная информация' }));
});
