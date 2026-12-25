/** @fileoverview Проверка области удаления и уведомления только после успешной записи. */
import { beforeEach, expect, it, vi } from 'vitest';
import type { Request, Response } from 'express';
import { deleteVariables } from '../botUsers/handlers/delete-variables';

const mocks = vi.hoisted(() => ({ query: vi.fn(), publish: vi.fn() }));
vi.mock('../../database/db', () => ({ pool: mocks }));
vi.mock('../../redis/redisClient', () => ({ getRedisPublisher: () => mocks }));
beforeEach(() => { vi.resetAllMocks(); mocks.query.mockResolvedValue({ rowCount: 1 }); });

/** Вызывает обработчик без подключения к рабочему проекту.
 * @param body - Тело команды.
 * @returns Методы ответа.
 */
async function send(body: unknown) {
  const res = { status: vi.fn(), json: vi.fn() };
  res.status.mockReturnValue(res);
  await deleteVariables({ params: { projectId: '12', userId: '123' }, body } as unknown as Request, res as unknown as Response);
  return res;
}

it('передаёт ключ целиком, не интерпретируя точки, кавычки и слеши', async () => {
  const key = "a.b/'";
  mocks.publish.mockResolvedValue(1);
  const res = await send({ tokenId: 7, key });
  expect(mocks.query).toHaveBeenCalledWith(expect.stringContaining('user_data - $4::text'), [12, 7, '123', key]);
  expect(mocks.publish).toHaveBeenCalledWith('variables:delete:12:7', JSON.stringify({ userId: '123', key }));
  expect(res.json).toHaveBeenCalledWith({ deleted: true, notified: true });
});

it('не допускает неявное удаление всех или изменение состояния диалога', async () => {
  for (const body of [{}, { all: true }, { tokenId: 7 }, { tokenId: 7, key: '__fsm_data__' },
    { tokenId: 7, key: 'city', all: true }]) expect((await send(body)).status).toHaveBeenCalledWith(400);
  expect(mocks.query).not.toHaveBeenCalled();
});

it('не рассылает уведомление, если запись не найдена или база недоступна', async () => {
  mocks.query.mockResolvedValueOnce({ rowCount: 0 }).mockRejectedValueOnce(new Error());
  for (const status of [404, 500]) expect((await send({ tokenId: 7, all: true })).status).toHaveBeenCalledWith(status);
  expect(mocks.publish).not.toHaveBeenCalled();
});

it('отличает сбой уведомления от сбоя записи при очистке всех ключей', async () => {
  mocks.publish.mockRejectedValue(new Error());
  const res = await send({ tokenId: 7, all: true });
  expect(mocks.query).toHaveBeenCalledWith(expect.stringContaining('__fsm_state__'), [12, 7, '123', null]);
  expect(res.json).toHaveBeenCalledWith({ deleted: true, notified: false });
});
