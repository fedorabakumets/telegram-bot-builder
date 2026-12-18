/** @fileoverview Проверка доступа к аккаунту проекта без требования совпадения двух Telegram ID. */
import { beforeEach, expect, it, vi } from 'vitest';
import { PgDialect } from 'drizzle-orm/pg-core';
import { canManageTelegramAccount } from '../../database/can-manage-telegram-account';

const query = vi.hoisted(() => ({ where: vi.fn(), select: vi.fn(), from: vi.fn(), innerJoin: vi.fn() }));
vi.mock('../../database/db', () => ({ db: query }));
beforeEach(() => {
  vi.clearAllMocks();
  query.select.mockReturnValue(query); query.from.mockReturnValue(query); query.innerJoin.mockReturnValue(query);
});

it('проверяет владельца проекта и подтверждение аккаунта без сравнения Telegram ID с владельцем', async () => {
  query.where.mockResolvedValue([{ id: 12 }]);
  expect(await canManageTelegramAccount(9, 12, 42)).toBe(true);
  const sql = new PgDialect().sqlToQuery(query.where.mock.calls[0][0]);
  /** Пауза запрещает обращаться к Telegram даже при подтверждённой сессии. */
  expect(sql.params).toEqual([9, 12, 42, true, false]);
  expect(sql.sql).toContain('"paused" = $5');
  expect(sql.sql).toContain('"telegram_user_id" is not null');
  expect(sql.sql).toContain('"session_secret" is not null');
  expect(sql.sql).toContain('"owner_id" =');
});

it('отказывает, если проект не принадлежит пользователю либо сессия не подтверждена', async () => {
  query.where.mockResolvedValue([]);
  expect(await canManageTelegramAccount(9, 12, 7)).toBe(false);
});
