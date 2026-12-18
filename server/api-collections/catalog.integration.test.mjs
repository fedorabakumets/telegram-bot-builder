/** @fileoverview Проверка общего каталога Telegram и проектных настроек в отдельной схеме PostgreSQL. */
import 'dotenv/config';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import pg from 'pg';
import { parseOpenApi } from '../../shared/api-collections/parser.ts';
import { resolveOperationTemplate } from '../../shared/api-collections/operation-template.ts';

test('Общий каталог доступен старым и новым проектам без копирования документа', async t => {
  const source = process.env.COLLECTIONS_TEST_DATABASE_URL || process.env.DATABASE_URL;
  if (!source || !['localhost', '127.0.0.1', '[::1]'].includes(new URL(source).hostname)) {
    t.skip('Для проверки нужна локальная PostgreSQL.');
    return;
  }
  const schema = 'catalog_test_' + randomUUID().replaceAll('-', '');
  const admin = new pg.Pool({ connectionString: source });
  const url = new URL(source);
  url.searchParams.set('options', '-c search_path=' + schema);
  const previous = process.env.DATABASE_URL;
  process.env.DATABASE_URL = url.href;
  t.after(async () => {
    if (previous === undefined) delete process.env.DATABASE_URL;
    else process.env.DATABASE_URL = previous;
    try { await admin.query('DROP SCHEMA IF EXISTS ' + schema + ' CASCADE'); }
    finally { await admin.end(); }
  });
  await admin.query('CREATE SCHEMA ' + schema);
  const { pool, closeDbPool } = await import('../database/db.ts');
  t.after(closeDbPool);
  assert.equal((await pool.query('SELECT current_schema() AS name')).rows[0].name, schema);
  await pool.query('CREATE TABLE bot_projects (id integer PRIMARY KEY)');
  await pool.query('INSERT INTO bot_projects VALUES (1)');
  for (const migration of ['0049_project_api_collections.sql', '0052_builtin_api_fields.sql']) {
    const sql = await readFile(new URL('../../migrations/' + migration, import.meta.url), 'utf8');
    await pool.query(sql);
    await pool.query(sql);
  }
  await pool.query('INSERT INTO bot_projects VALUES (2), (3)');
  const { listCatalog, getCatalogDetail, readCatalogDocument, saveCatalogFields } = await import('./catalog.ts');
  const { saveCollection, exportCollections } = await import('./store.ts');
  const catalog = await listCatalog(1);
  assert.equal(catalog.length, 1);
  assert.deepEqual(await listCatalog(2), catalog);
  const [{ id, title, builtin, operationCount }] = catalog;
  assert.equal(title, 'Telegram Bot API');
  assert.equal(builtin, true);
  const detail = await getCatalogDetail(1, id);
  assert.equal(detail.operations.length, operationCount);
  assert.ok(detail.operations.some(item => item.path === '/sendMessage' && item.method === 'POST'));

  const path = '/getUpdates';
  const method = 'POST';
  const fields = [{ in: 'query', name: 'offset' }];
  /**
   * Получает видимые поля через тот же шаблон, который используется при создании HTTP-ноды.
   * @param projectId - Проверяемый проект.
   * @param collectionId - Выбранный элемент каталога.
   * @returns Имена полей, видимых при открытии формы.
   */
  async function visibleNames(projectId, collectionId) {
    const document = await readCatalogDocument(projectId, collectionId, path, method);
    return resolveOperationTemplate(document, path, method).parameters
      .filter(field => field.showInitially).map(field => field.name);
  }
  await t.test('Изменение видимости не затрагивает другие проекты и экспорт', async () => {
    await saveCatalogFields(1, id, path, method, fields);
    assert.deepEqual(await visibleNames(1, id), ['offset']);
    assert.deepEqual(await visibleNames(2, id), []);
    assert.deepEqual(await exportCollections(1), []);
    assert.equal((await pool.query('SELECT id FROM project_api_collections')).rowCount, 0);
    await saveCatalogFields(1, id, path, method, []);
    assert.deepEqual(await visibleNames(1, id), []);
    await saveCatalogFields(1, id, path, method, fields);
    await pool.query('DELETE FROM bot_projects WHERE id = 1');
    assert.equal((await pool.query('SELECT project_id FROM project_builtin_api_fields')).rowCount, 0);
  });
  await t.test('Старый импорт сохраняет выбор полей без дубля в каталоге', async () => {
    const copy = structuredClone(await readCatalogDocument(2, id, path, method));
    copy.paths[path].post['x-botcraft-visible-fields'] = fields;
    const imported = await saveCollection(3, 'legacy', parseOpenApi(JSON.stringify(copy)));
    const items = await listCatalog(3);
    assert.equal(items.length, 1);
    assert.equal(items[0].id, imported.meta.id);
    assert.equal(items[0].builtin, true);
    assert.deepEqual(await visibleNames(3, items[0].id), ['offset']);
    assert.equal(await getCatalogDetail(2, imported.meta.id), null);
    assert.deepEqual(await visibleNames(2, id), []);
    copy.paths[path].post.summary = 'Проектный вариант метода';
    await saveCollection(2, 'custom', parseOpenApi(JSON.stringify(copy)));
    assert.equal((await listCatalog(2)).length, 2);
  });
});
