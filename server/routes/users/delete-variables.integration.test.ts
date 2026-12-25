/** @fileoverview Проверка конкурирующего удаления и записи ответа на двух соединениях PostgreSQL. */
import { expect, it, vi } from 'vitest';
import type { Request, Response } from 'express';
import { readFileSync } from 'node:fs';
import { createImportTestDatabase } from './import-users-test-database';
import { deleteVariableSql } from '../botUsers/delete-variable-sql';
import { deleteVariables } from '../botUsers/handlers/delete-variables';

const query = vi.hoisted(() => vi.fn());
vi.mock('../../database/db', () => ({ pool: { query } }));
vi.mock('../../redis/redisClient', () => ({ getRedisPublisher: () => null }));

/** Получает запрос из шаблона генератора, сохраняя порядок параметров asyncpg.
 * @returns SQL записи одного ответа в таблицу пользователей.
 */
function answerSql() {
  const code = readFileSync(new URL('../../../lib/templates/database/database.py.jinja2', import.meta.url), 'utf8');
  const fn = code.slice(code.indexOf('async def update_user_data_in_db('));
  const sql = fn.match(/await conn\.execute\("""([\s\S]*?)""", user_id, PROJECT_ID, TOKEN_ID,/);
  if (!sql) throw new Error('В генераторе не найден запрос сохранения ответа');
  return sql[1];
}

it.each([false, true])('ответ не возвращает удалённые ключи, очистка всех = %s', async all => {
  const db = createImportTestDatabase();
  try {
    await db.setup();
    await db.pool.query(`CREATE TABLE bot_tokens(id integer, project_id integer);
      INSERT INTO bot_tokens VALUES(7,12);
      INSERT INTO bot_users(user_id,project_id,token_id,user_data)
      VALUES (123,12,7,'{"city":"Омск","age":25,"__fsm_data__":{}}')`);
    const first = await db.pool.connect();
    const second = await db.pool.connect();
    try {
      await first.query('BEGIN');
      query.mockImplementation((sql, args) => first.query(sql, args));
      const body = all ? { tokenId: 7, all: true } : { tokenId: 7, key: 'city' };
      const json = vi.fn();
      await deleteVariables({ params: { projectId: '12', userId: '123' }, body } as unknown as Request,
        { json } as unknown as Response);
      expect(json).toHaveBeenCalledWith({ deleted: true, notified: false, invalidated: false });

      /** Снимок второго соединения ещё содержит удалённый город. */
      const before = (await second.query('SELECT pg_backend_pid() pid, user_data FROM bot_users')).rows[0];
      expect(before.user_data.city).toBe('Омск');
      const pending = second.query(answerSql(), [123, 12, 7, JSON.stringify({ interests: 'Книги, кино' })]);
      try {
        await expect.poll(async () => (await first.query(
          'SELECT pg_backend_pid() = ANY(pg_blocking_pids($1)) AS blocked', [before.pid])).rows[0].blocked,
          { timeout: 3000 }).toBe(true);
      } finally {
        await first.query('COMMIT');
        await pending;
      }
      const result = await second.query('SELECT user_data FROM bot_users');
      expect(result.rows[0].user_data).toEqual({ __fsm_data__: {}, interests: 'Книги, кино', ...(all ? {} : { age: 25 }) });
    } finally {
      first.release(true);
      second.release();
    }
  } finally {
    await db.cleanup();
  }
}, 15000);

/** Проверяет совпадающие имена в JSON-строке, объекте и независимых плоских ключах. */
it('удаляет вложенные дубли, сохраняя независимые поля, другие диалоги и другие токены', async () => {
  const db = createImportTestDatabase();
  try {
    await db.setup();
    const data = {
      profile: JSON.stringify({ city: 'Омск', age: 25 }), 'profile.city': 'Омск', 'profile.age': 42,
      'profile.extra': 'x', age: 12, __fsm_state__: 'pending', __fsm_data__: JSON.stringify({ age: 12, step: 7, profile: { city: 'Омск' } }),
    };
    await db.pool.query('CREATE TABLE bot_tokens(id integer, project_id integer); INSERT INTO bot_tokens VALUES(7,12)');
    await db.pool.query(`INSERT INTO bot_users(user_id,project_id,token_id,user_data)
      VALUES (123,12,7,$1),(124,12,7,$1),(123,12,8,$1)`, [data]);
    /** Читает только целевую карточку с синтетическими данными. */
    const read = async () => (await db.pool.query('SELECT user_data FROM bot_users WHERE user_id=123 AND token_id=7')).rows[0].user_data;
    await db.pool.query(deleteVariableSql, [12, 7, 123, 'profile.city']);
    const first = await read();
    expect(JSON.parse(first.profile)).toEqual({ age: 25 });
    expect(JSON.parse(first.__fsm_data__).profile).toEqual({});
    expect(first).not.toHaveProperty(['profile.city']);
    await db.pool.query('UPDATE bot_users SET user_data=$1 WHERE user_id=123 AND token_id=7', [data]);
    await db.pool.query(deleteVariableSql, [12, 7, 123, 'profile']);
    const second = await read();
    expect(second).not.toHaveProperty(['profile.city']);
    expect(second['profile.age']).toBe(42);
    expect(second['profile.extra']).toBe('x');
    await db.pool.query(deleteVariableSql, [12, 7, 123, null]);
    const last = await read();
    expect(last.__fsm_state__).toBe('pending');
    expect(JSON.parse(last.__fsm_data__)).toEqual({ step: 7 });
    const others = await db.pool.query('SELECT user_data FROM bot_users WHERE user_id<>123 OR token_id<>7');
    expect(others.rows.map(r => r.user_data)).toEqual([data, data]);
  } finally {
    await db.cleanup();
  }
});
