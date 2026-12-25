/** @fileoverview Создание изолированных таблиц на одном соединении локальной PostgreSQL. */
import type { TestContext } from 'node:test';
import { Client } from 'pg';

/**
 * Создаёт временные таблицы, переживающие COMMIT/ROLLBACK проверяемых функций.
 * Закрытие соединения после любого исхода теста удаляет все записи и последовательности.
 * @param context - Контекст теста для гарантированного закрытия соединения.
 * @returns Подключение только к временным таблицам данного теста.
 */
export async function tableTestDatabase(context: TestContext): Promise<Client> {
  const connectionString = process.env.LOCAL_DATABASE_TEST_URL;
  if (!connectionString) throw new Error('Для тестов таблиц задайте LOCAL_DATABASE_TEST_URL локальной PostgreSQL');
  const url = new URL(connectionString);
  if (!['localhost', '127.0.0.1', '[::1]'].includes(url.hostname) || url.searchParams.has('host')) {
    throw new Error('Проверки таблиц разрешены только на локальной PostgreSQL');
  }
  const client = new Client({ connectionString, connectionTimeoutMillis: 5000 });
  context.after(async () => { await client.end(); });
  await client.connect();
  /** Изолируем область поиска, чтобы опечатка в запросе не привела к обращению к public. */
  await client.query(`
    SET search_path = pg_temp;
    CREATE TEMP TABLE bot_projects (
      id serial PRIMARY KEY, name text NOT NULL, data jsonb NOT NULL,
      revision integer NOT NULL DEFAULT 0, updated_at timestamptz DEFAULT now()
    );
    CREATE TEMP TABLE bot_tables (
      id serial PRIMARY KEY, project_id integer NOT NULL REFERENCES bot_projects(id) ON DELETE CASCADE,
      name varchar(255) NOT NULL, created_at timestamptz DEFAULT now()
    );
    CREATE TEMP TABLE bot_table_columns (
      id serial PRIMARY KEY, table_id integer NOT NULL REFERENCES bot_tables(id) ON DELETE CASCADE,
      name varchar(255) NOT NULL, settings jsonb NOT NULL DEFAULT '{}', position integer NOT NULL DEFAULT 0
    );
    CREATE TEMP TABLE bot_table_rows (
      id serial PRIMARY KEY, table_id integer NOT NULL REFERENCES bot_tables(id) ON DELETE CASCADE,
      row_index integer NOT NULL, data jsonb NOT NULL DEFAULT '{}'
    );
  `);
  return client;
}
