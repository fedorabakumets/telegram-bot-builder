/** @fileoverview Проверка выдачи каталога и выбора прокси без раскрытия реквизитов. */
import type { Request, Response } from 'express';
import { expect, it, vi } from 'vitest';
import { handleProjectProxy } from './project-proxy-catalog';

const mocks = vi.hoisted(() => ({ list: vi.fn(), save: vi.fn(), add: vi.fn(), resolve: vi.fn() }));
vi.mock('../../database/project-proxy-catalog', () => ({ projectProxyCatalog: mocks.list, addProjectProxy: mocks.add }));
vi.mock('../../database/project-telegram-accounts-store', () => ({ setProjectTelegramAccountProxy: mocks.save }));
vi.mock('../../bots/project-telegram-accounts/proxy', () => ({
  normalizeProjectTelegramProxy: (value: unknown) => value, resolveProjectTelegramProxy: mocks.resolve,
}));
const address = { type: 'socks5', host: 'proxy.example', port: 1080 };
const proxy = { ...address, username: 'test', password: 'secret' };
const id = 'account:4:legacy';

/**
 * Имитирует запрос после проверки прав владельца.
 * @param method - Метод обращения к каталогу.
 * @param body - Тело запроса.
 * @returns Ответ обработчика.
 */
async function run(method: string, body = {}) {
  const params = { projectId: '9', accountId: method === 'PUT' ? '5' : undefined };
  const res = { set: vi.fn(), status: vi.fn().mockReturnThis(), json: vi.fn() };
  await handleProjectProxy({ method, params, body } as unknown as Request, res as unknown as Response, vi.fn());
  return res;
}

it('возвращает только адрес и идентификатор старого прокси', async () => {
  mocks.list.mockResolvedValueOnce(new Map([[id, proxy]]));
  expect((await run('GET')).json).toHaveBeenCalledWith({ proxies: [{ ...address, id }] });
  expect(mocks.list).toHaveBeenCalledWith(9);
});

it('не подключает отсутствующий в проекте прокси', async () => {
  mocks.list.mockResolvedValueOnce(new Map());
  mocks.save.mockClear();
  expect((await run('PUT', { id })).status).toHaveBeenCalledWith(400);
  expect(mocks.save).not.toHaveBeenCalled();
});

it('переносит реквизиты сервером после проверки адреса', async () => {
  mocks.list.mockResolvedValueOnce(new Map([[id, proxy]]));
  mocks.save.mockResolvedValueOnce({ id: 5 });
  expect((await run('PUT', { id })).json).toHaveBeenCalledWith({ ok: true });
  expect(mocks.resolve).toHaveBeenCalledWith(proxy);
  expect(mocks.save).toHaveBeenCalledWith(9, 5, proxy);
});

it('сохраняет отдельный прокси без карточки', async () => {
  mocks.add.mockResolvedValueOnce('project:12');
  expect((await run('POST', { proxy })).json).toHaveBeenCalledWith({ id: 'project:12' });
  expect(mocks.add).toHaveBeenCalledWith(9, proxy);
});
