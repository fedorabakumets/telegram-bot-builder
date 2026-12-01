/** @fileoverview Проверка изоляции фонового соединения от десяти HTTP-соединений приложения. */
import { expect, it, vi } from 'vitest';
const factory = vi.hoisted(() => vi.fn());
vi.mock('pg', () => ({ Pool: class {
  /** Запоминает только переданные настройки без подключения к сети. */
  constructor(options: unknown) { factory(options); }
} }));
import type { Pool } from 'pg';
import { createHistoryBackfillPool } from './history-backfill-pool';

it('сохраняет транспорт, ограничивая фоновые соединения и срок ожидания', () => {
  const options = { connectionString: 'postgres://example', ssl: { rejectUnauthorized: true }, max: 10, min: 1 };
  const apiPool = { options } as unknown as Pool;
  expect(createHistoryBackfillPool(apiPool)).not.toBe(apiPool);
  expect(factory).toHaveBeenCalledWith(expect.objectContaining({
    connectionString: options.connectionString, ssl: options.ssl, max: 1, min: 0,
    connectionTimeoutMillis: 5000, statement_timeout: 30000, query_timeout: 35000,
  }));
  expect(options.max).toBe(10);
});
