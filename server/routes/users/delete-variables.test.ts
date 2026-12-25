/** @fileoverview Проверка области удаления и уведомления только после успешной записи. */
import { beforeEach, expect, it, vi } from 'vitest';
import type { Request, Response } from 'express';
import { deleteVariables } from '../botUsers/handlers/delete-variables';

const mocks = vi.hoisted(() => ({ query: vi.fn(), publish: vi.fn(), get: vi.fn(), eval: vi.fn(), scope: vi.fn() }));
vi.mock('../../database/db', () => ({ pool: mocks }));
vi.mock('../../redis/redisClient', () => ({ getRedisPublisher: () => mocks }));
vi.mock('../botUsers/user-redis-scope', () => ({ userRedisScope: mocks.scope }));
beforeEach(() => {
  vi.resetAllMocks();
  mocks.query.mockResolvedValue({ rowCount: 1, rows: [{ keys: ['city'] }] });
  mocks.scope.mockResolvedValue({ telegramBotId: 999, ownerId: 42 });
  mocks.eval.mockResolvedValue(1);
});

/** Вызывает обработчик без подключения к рабочему проекту.
 * @param body - Тело команды.
 * @param projectId - Текст идентификатора из маршрута.
 * @returns Методы ответа.
 */
async function send(body: unknown, projectId = '12') {
  const res = { status: vi.fn(), json: vi.fn() };
  res.status.mockReturnValue(res);
  await deleteVariables({ params: { projectId, userId: '123' }, body } as unknown as Request, res as unknown as Response);
  return res;
}

it('передаёт ключ целиком, не интерпретируя точки, кавычки и слеши', async () => {
  const key = "a.b/'";
  mocks.publish.mockResolvedValue(1);
  mocks.query.mockResolvedValueOnce({ rowCount: 1, rows: [{ keys: [key] }] });
  const res = await send({ tokenId: 7, key });
  expect(mocks.query).toHaveBeenCalledWith(expect.stringContaining('FOR UPDATE'), [12, 7, '123', key]);
  const event = JSON.parse(mocks.publish.mock.calls[0][1]);
  expect(event).toEqual({ userId: '123', key, id: expect.any(String) });
  expect(mocks.publish.mock.calls[0][0]).toBe('variables:delete:12:7');
  expect(mocks.eval).toHaveBeenCalledWith(expect.stringContaining('HSET'), 8,
    ...[12, 0, -12, 42].flatMap(group => [`tbb:demand:{999}:state:${group}:7`, `tbb:demand:{999}:state:${group}:7:deletions`]),
    JSON.stringify(['123', key]), event.id);
  expect(res.json).toHaveBeenCalledWith({ deleted: true, notified: true, invalidated: true });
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
  expect(res.json).toHaveBeenCalledWith({ deleted: true, notified: false, invalidated: false });
});

it('не принимает запись проекта в экспоненциальном формате', async () => {
  expect((await send({ tokenId: 7, all: true }, '1e2')).status).toHaveBeenCalledWith(400);
  expect(mocks.query).not.toHaveBeenCalled();
});

it('при неизвестном Redis бота сигнализирует о частичном результате', async () => {
  mocks.scope.mockResolvedValue(null);
  const res = await send({ tokenId: 7, key: 'city' });
  expect(mocks.eval).not.toHaveBeenCalled();
  expect(mocks.publish).not.toHaveBeenCalled();
  expect(res.json).toHaveBeenCalledWith({ deleted: true, notified: false, invalidated: false });
});

it('при сбое записи маркера не подтверждает очистку снимка', async () => {
  mocks.eval.mockRejectedValueOnce(new Error());
  const res = await send({ tokenId: 7, key: 'city' });
  expect(mocks.publish).not.toHaveBeenCalled();
  expect(res.json).toHaveBeenCalledWith({ deleted: true, notified: false, invalidated: false });
});

it('сохраняет новые поля при одновременной правке FSM и передаёт дубли в снимок и работающему боту', async () => {
  mocks.query.mockResolvedValueOnce({ rowCount: 1, rows: [{ keys: ['profile', 'profile.city'] }] });
  mocks.get.mockResolvedValueOnce('{"profile.city":"Омск"}')
    .mockResolvedValueOnce('{"profile.city":"Омск","rating":9007199254740993}');
  mocks.eval.mockResolvedValueOnce(1).mockResolvedValueOnce(0).mockResolvedValueOnce(1);
  const res = await send({ tokenId: 7, key: 'profile' });
  expect(mocks.eval.mock.calls[0][10]).toBe(JSON.stringify(['123', 'profile', ['profile.city']]));
  expect(JSON.parse(mocks.publish.mock.calls[0][1]).deletedKeys).toEqual(['profile.city']);
  expect(mocks.eval.mock.calls[2][4]).toBe('{"rating":9007199254740993}');
  expect(mocks.get).toHaveBeenCalledWith('fsm:data:7:123');
  expect(res.json).toHaveBeenCalledWith({ deleted: true, notified: false, invalidated: true });
});

it('убирает удалённый ответ из вложенного объекта диалога, сохраняя служебные поля', async () => {
  mocks.query.mockResolvedValueOnce({ rowCount: 1, rows: [{ keys: ['profile.city'] }] });
  mocks.get.mockResolvedValueOnce('{"profile":{"city":"Омск","age":25},"step":3}');
  await send({ tokenId: 7, key: 'profile.city' });
  expect(mocks.eval.mock.calls[1][4]).toBe('{"profile":{"age":25},"step":3}');
});
