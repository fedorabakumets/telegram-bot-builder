/** @fileoverview Проверка удаления контактов в изолированной схеме с несколькими ботами и проектами. */
import { afterAll, beforeAll, beforeEach, expect, it, vi } from 'vitest';
import type { Request, Response } from 'express';
import { createImportTestDatabase } from './import-users-test-database';
import { deleteBotUserHandler } from '../botUsers/handlers/deleteBotUserHandler';
import { clearBotUsersHandler } from '../botUsers/handlers/clearBotUsersHandler';

const mocks = vi.hoisted(() => ({ connect: vi.fn(), query: vi.fn(), invalidate: vi.fn() }));
vi.mock('../../database/db', () => ({ pool: mocks }));
vi.mock('../botUsers/invalidate-user-data', () => ({ invalidateUserData: mocks.invalidate }));
const db = createImportTestDatabase();
beforeAll(async () => {
  await db.setup();
  await db.pool.query('CREATE TABLE bot_tokens(project_id integer,id integer); INSERT INTO bot_tokens VALUES(1,11),(1,12),(2,13)');
  mocks.connect.mockImplementation(() => db.pool.connect());
  mocks.query.mockImplementation((sql, values) => db.pool.query(sql, values));
});
afterAll(() => db.cleanup());
beforeEach(async () => {
  vi.clearAllMocks();
  mocks.invalidate.mockResolvedValue({ invalidated: true });
  await db.pool.query(`TRUNCATE bot_messages,bot_users;
    INSERT INTO bot_users(project_id,token_id,user_id) VALUES(1,11,101),(1,12,101),(1,12,102),(2,13,101);
    INSERT INTO bot_messages SELECT project_id,token_id,user_id::text,'private' FROM bot_users`);
});

/**
 * Вызывает один из обработчиков после проверки доступа к тестовому проекту.
 * @param query - Выбранная область удаления.
 * @param userId - Контакт или отсутствие при полной очистке.
 * @param project - Параметр пути для проверки некорректных идентификаторов.
 * @returns Код и содержимое ответа.
 */
async function remove(query: unknown, userId?: string, project = '1') {
  const res = { status: vi.fn(), json: vi.fn() };
  res.status.mockReturnValue(res);
  const params = userId === undefined ? { id: project } : { projectId: project, userId };
  const handler = userId === undefined ? clearBotUsersHandler : deleteBotUserHandler;
  await handler({ params, query } as unknown as Request, res as unknown as Response);
  return { status: res.status.mock.calls[0]?.[0] ?? 200, body: res.json.mock.calls[0]?.[0] };
}

/** Сверяет обе таблицы, включая оставшиеся записи соседнего проекта.
 * @param expected - Упорядоченные пары идентификаторов бота и контакта.
 */
async function expectRemaining(expected: string[]) {
  for (const table of ['bot_users', 'bot_messages']) {
    const { rows } = await db.pool.query(`SELECT token_id || ':' || user_id AS pair FROM ${table} ORDER BY pair`);
    expect(rows.map(row => row.pair)).toEqual(expected);
  }
}

it('удаляет контакт во всех ботах подтверждённого проекта без затрагивания чужих данных', async () => {
  const result = await remove({ allBots: 'true' }, '101');
  expect(result.body).toMatchObject({ deletedUsers: 2, deletedMessages: 2, invalidated: true });
  expect(mocks.invalidate).toHaveBeenCalledWith(1, 11, '101');
  expect(mocks.invalidate).toHaveBeenCalledWith(1, 12, '101');
  expect(mocks.invalidate).toHaveBeenCalledTimes(2);
  await expectRemaining(['12:102', '13:101']);
});

it('удаляет лишь выбранную связь и сообщает о сбое очистки памяти после фиксации данных', async () => {
  mocks.invalidate.mockRejectedValueOnce(new Error('Ошибка Redis'));
  expect((await remove({ tokenId: '12' }, '101')).body).toMatchObject({ deletedUsers: 1, invalidated: false });
  expect(mocks.invalidate).toHaveBeenCalledExactlyOnceWith(1, 12, '101');
  await expectRemaining(['11:101', '12:102', '13:101']);
});

it('отличает очистку одного бота от очистки проекта, включая пустые снимки', async () => {
  expect((await remove({ tokenId: '12' })).body.deletedUsers).toBe(2);
  expect(mocks.invalidate).toHaveBeenCalledExactlyOnceWith(1, 12, undefined);
  await expectRemaining(['11:101', '13:101']);
  mocks.invalidate.mockClear();
  expect((await remove({ allBots: 'true' })).body.deletedUsers).toBe(1);
  expect(mocks.invalidate).toHaveBeenCalledWith(1, 11, undefined);
  expect(mocks.invalidate).toHaveBeenCalledWith(1, 12, undefined);
  await expectRemaining(['13:101']);
});

it('отклоняет чужого бота, неявную или противоречивую область до начала транзакции', async () => {
  for (const uid of [undefined, '101']) {
    for (const query of [{}, { tokenId: 'x' }, { allBots: 'true', tokenId: '11' }, { tokenId: ['11', '12'] }]) {
      expect((await remove(query, uid)).status).toBe(400);
    }
    expect((await remove({ allBots: 'true' }, uid, '1e2')).status).toBe(400);
    expect((await remove({ tokenId: '13' }, uid)).status).toBe(404);
  }
  expect((await remove({ allBots: 'true' }, '0')).status).toBe(400);
  expect(mocks.connect).not.toHaveBeenCalled();
  expect(mocks.invalidate).not.toHaveBeenCalled();
});

it('не оповещает бота при откате транзакции', async () => {
  mocks.connect.mockRejectedValueOnce(new Error('Нет соединения'));
  expect((await remove({ allBots: 'true' })).status).toBe(500);
  expect(mocks.invalidate).not.toHaveBeenCalled();
  await expectRemaining(['11:101', '12:101', '12:102', '13:101']);
});
