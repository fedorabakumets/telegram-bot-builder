/** @fileoverview Проверка полноты экспорта схемы при создании пустой БД через Drizzle. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { is } from 'drizzle-orm';
import { getTableConfig, PgTable } from 'drizzle-orm/pg-core';
import * as schema from './schema';

test('Для каждого внешнего ключа доступна целевая таблица в схеме Drizzle', () => {
  const tables = Object.values(schema).filter(value => is(value, PgTable));
  const names = new Set(tables.map(table => getTableConfig(table).name));
  const missing: string[] = [];
  for (const table of tables) {
    const { name, foreignKeys } = getTableConfig(table);
    for (const key of foreignKeys) {
      const target = getTableConfig(key.reference().foreignTable).name;
      if (!names.has(target)) missing.push(`${name} → ${target}`);
    }
  }
  assert.ok(names.has('bot_users'));
  assert.deepEqual(missing, []);
});
