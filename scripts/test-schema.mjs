/** @fileoverview Создание схемы Drizzle только в пустой изолированной базе для интеграционных тестов. */
import { register } from 'tsx/esm/api';
import pg from 'pg';
import { createRequire } from 'node:module';

const url = new URL(process.env.LOCAL_DATABASE_TEST_URL ?? '');
if (url.search || !['localhost', '127.0.0.1', '[::1]'].includes(url.hostname) || !/^\/(bc_goal_\w+|botcraft_test)$/.test(url.pathname)) {
  throw new Error('Нужна отдельная локальная база botcraft_test или bc_goal_*');
}
register();
const { generateDrizzleJson, generateMigration } = createRequire(import.meta.url)('drizzle-kit/api');
const schema = await import('../shared/schema.ts');
const statements = await generateMigration(generateDrizzleJson({}), generateDrizzleJson(schema));
/** Составные внешние ключи требуют уникальных индексов, в том числе bot_tokens_project_id_id. */
const references = sql => /\bFOREIGN KEY\b/i.test(sql);
const ordered = [...statements.filter(sql => !references(sql)), ...statements.filter(references)];
const db = new pg.Client({ connectionString: url.href });
await db.connect();
try {
  await db.query('BEGIN');
  if ((await db.query("SELECT 1 FROM pg_tables WHERE schemaname = 'public' LIMIT 1")).rowCount) {
    throw new Error('Схема public должна быть пустой');
  }
  for (const sql of ordered) await db.query(sql);
  await db.query('SELECT user_id FROM bot_users LIMIT 0');
  await db.query('COMMIT');
} finally {
  await db.end();
}
