/** @fileoverview Проверка доступа, валидации и изоляции операций списка прокси через HTTP. */
import { once } from 'node:events';
import type { AddressInfo } from 'node:net';
import express from 'express';
import { afterAll, beforeAll, beforeEach, expect, it, vi } from 'vitest';
import { registerAccountProxyLibrary } from './account-proxy-library-routes';
import { reserveAccountOperation } from './account-operation';

const mocks = vi.hoisted(() => ({
  list: vi.fn(), add: vi.fn(), remove: vi.fn(), select: vi.fn(), lookup: vi.fn(),
  /** Ошибка сохранённого варианта, безопасная для владельца. */
  Conflict: class AccountProxyLibraryError extends Error {},
}));
vi.mock('../../database/account-proxy-library', () => ({
  listAccountProxies: mocks.list, addAccountProxy: mocks.add, removeAccountProxy: mocks.remove,
  AccountProxyLibraryError: mocks.Conflict,
}));
vi.mock('../../database/select-account-proxy', () => ({ selectAccountProxy: mocks.select }));
vi.mock('../../database/project-telegram-account-edit-lock', () => ({
  /** Ошибка конкурирующего переноса аккаунта. */
  ProjectTelegramAccountCutoverActiveError: class extends Error {},
}));
vi.mock('../auth/utils/isSkipAuthEnabled', () => ({ isSkipAuthEnabled: () => false }));
vi.mock('node:dns/promises', () => ({ lookup: mocks.lookup }));

const id = 'a0ebcaef-a9f5-4bfc-acdb-a6f6b3b18292';
const metadata = { type: 'socks5', host: 'proxy.example', port: 1080 };
const input = { ...metadata, username: 'test-user', password: 'test-pass' };
const entry = { ...metadata, id, hasPassword: true, active: false };
const app = express();
/** Каждый тест получает независимый лимит запросов владельца. */
let actor = 8;
app.use(express.json());
app.use((req, _res, next) => {
  if (!req.get('x-anonymous')) Object.assign(req, { user: { id: actor }, session: { telegramUser: { id: actor } } });
  if (req.get('x-agent')) req.mcpAgentToken = 'test';
  next();
});
registerAccountProxyLibrary(app, (req, res, next) => {
  if (req.get('x-disabled')) res.sendStatus(404);
  else next();
}, (req, res, next) => {
  if (req.get('x-member')) res.sendStatus(403);
  else next();
});
let server: ReturnType<typeof app.listen>;
let url: string;
beforeAll(async () => {
  server = app.listen(0, '127.0.0.1');
  await once(server, 'listening');
  url = `http://127.0.0.1:${(server.address() as AddressInfo).port}/api/projects/9/telegram-accounts/12/proxies`;
});
afterAll(() => new Promise<void>(resolve => server.close(() => resolve())));
beforeEach(() => {
  actor++;
  vi.resetAllMocks();
  mocks.lookup.mockResolvedValue([{ address: '8.8.8.8' }]);
  mocks.list.mockResolvedValue([{ ...entry, ...input }]);
  mocks.add.mockResolvedValue([entry]);
  mocks.remove.mockResolvedValue([]);
});

/**
 * Отправляет запрос к тестовому серверу без настоящих учётных данных.
 * @param method - Метод HTTP.
 * @param suffix - Путь варианта.
 * @param body - Тело изменения.
 * @param extra - Переопределения для проверок доступа.
 * @returns Ответ маршрута.
 */
function send(method: string, suffix = '', body: unknown = {}, extra: Record<string, string> = {}) {
  return fetch(url + suffix, {
    method, headers: { 'sec-fetch-site': 'same-origin', ...(method === 'GET' ? {} : { 'content-type': 'application/json' }), ...extra },
    body: method === 'GET' ? undefined : JSON.stringify(body),
  });
}

it.each([['GET', ''], ['POST', ''], ['DELETE', '/' + id], ['POST', '/' + id + '/select']])(
  'защищает %s %s правами проекта и личным входом владельца', async (method, suffix) => {
    const body = method === 'POST' && !suffix ? { proxy: input } : {};
    expect((await send(method, suffix, body, { 'x-disabled': '1' })).status).toBe(404);
    for (const header of ['x-member', 'x-agent', 'x-anonymous', 'sec-fetch-site']) {
      expect((await send(method, suffix, body, { [header]: 'cross-site' })).status).toBe(403);
    }
    for (const mock of [mocks.list, mocks.add, mocks.remove, mocks.select, mocks.lookup]) expect(mock).not.toHaveBeenCalled();
  },
);

it('выдаёт только список выбранной карточки и запрещает кеширование', async () => {
  const res = await send('GET');
  expect(res.headers.get('cache-control')).toContain('no-store');
  expect(await res.json()).toEqual({ proxies: [entry] });
  expect(mocks.list).toHaveBeenCalledWith(9, 12);
});

it('проверяет DNS и сохраняет нормализованный адрес без переключения или выдачи пароля', async () => {
  const res = await send('POST', '', { proxy: { ...input, host: 'Proxy.Example' } });
  expect(res.status).toBe(201);
  expect(await res.json()).toEqual({ proxies: [entry] });
  expect(mocks.lookup).toHaveBeenCalledOnce();
  expect(mocks.add).toHaveBeenCalledWith(9, 12, input);
  expect(mocks.select).not.toHaveBeenCalled();
});

it('отклоняет посторонние параметры, внутренние адреса и пустые настройки', async () => {
  mocks.lookup.mockResolvedValue([{ address: '127.0.0.1' }]);
  for (const proxy of [null, { ...input, active: true }, { ...input, port: -1 }, { ...input, host: '10.0.0.1' }, input]) {
    expect((await send('POST', '', { proxy })).status).toBe(400);
  }
  expect(mocks.add).not.toHaveBeenCalled();
});

it('переключает и удаляет только по проверенному идентификатору', async () => {
  expect((await send('POST', '/bad/select')).status).toBe(400);
  expect((await send('DELETE', '/bad')).status).toBe(400);
  expect((await send('POST', '/' + id + '/select', { proxy: input })).status).toBe(400);
  expect((await send('POST', '/' + id + '/select')).status).toBe(200);
  expect(mocks.select).toHaveBeenCalledExactlyOnceWith(9, 12, id);
  expect(await (await send('DELETE', '/' + id)).json()).toEqual({ proxies: [] });
  expect(mocks.remove).toHaveBeenCalledExactlyOnceWith(9, 12, id);
});

it('не меняет прокси при занятой карточке', async () => {
  const release = reserveAccountOperation(9, 12, express.response);
  try {
    expect((await send('POST', '/' + id + '/select')).status).toBe(409);
    expect(mocks.select).not.toHaveBeenCalled();
  } finally { release?.(); }
});

it('ограничивает изменения владельца, сохраняя возможность читать список', async () => {
  for (let i = 0; i < 20; i++) expect((await send('DELETE', '/' + id)).status).toBe(200);
  expect((await send('POST', '', { proxy: input })).status).toBe(429);
  expect(mocks.add).not.toHaveBeenCalled();
  expect((await send('GET')).status).toBe(200);
});

it('различает конфликт и внутреннюю ошибку и освобождает карточку после исключения', async () => {
  mocks.remove.mockRejectedValueOnce(new mocks.Conflict('Прокси используется')).mockRejectedValueOnce(new Error(input.password));
  expect((await send('DELETE', '/' + id)).status).toBe(409);
  const failed = await send('DELETE', '/' + id);
  expect(failed.status).toBe(500);
  expect(await failed.text()).not.toContain(input.password);
  expect((await send('DELETE', '/' + id)).status).toBe(200);
});
