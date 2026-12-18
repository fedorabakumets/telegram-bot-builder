/** @fileoverview Проверка штатного маршрута записи на отдельной схеме PostgreSQL. */
import assert from 'node:assert/strict';
import { once } from 'node:events';
import express from 'express';
import { rateLimit } from 'express-rate-limit';
import { MAX_SPEC_BYTES } from '../../shared/api-collections/types.ts';
import { createRequestBodyParsers } from '../middleware/request-body-parsers.ts';

/**
 * Проверяет запись расширения видимости при импорте через персональный токен и сессию.
 * @param origin - Адрес изолированного HTTP-сервера.
 * @param pool - Соединение с временной схемой теста.
 */
async function assertImportAccess(origin, pool) {
  const project = await pool.query('INSERT INTO bot_projects (owner_id,name,data) VALUES (101,$1,$2) RETURNING id', ['Права импорта', {}]);
  const endpoint = origin + '/api/projects/' + project.rows[0].id + '/api-collections';
  const param = { in: 'query', name: 'filter' };
  const spec = { openapi: '3.0.3', info: { title: 'Проверка', version: '1' }, paths: {
    '/items': { get: { parameters: [{ ...param, schema: { type: 'string' } }], 'x-botcraft-visible-fields': [param] } },
  } };
  const headers = { 'Content-Type': 'application/json', 'test-user': '101' };
  const post = (scopes, body = JSON.stringify(spec)) => fetch(endpoint, { method: 'POST', body,
    headers: scopes ? { ...headers, 'test-scopes': scopes } : headers });
  const denied = await post('read');
  assert.equal(denied.status, 403);
  assert.equal((await denied.json()).code, 'AGENT_WRITE_REQUIRED');
  assert.equal((await post('read', '[')).status, 403);
  assert.equal((await post('read,write')).status, 201);
  const viaSession = await post(undefined);
  assert.equal(viaSession.status, 200);
  const { id } = await viaSession.json();
  const resource = await fetch(endpoint + '/' + id + '/operation?method=GET&path=%2Fitems',
    { headers: { ...headers, 'test-scopes': 'read' } });
  assert.equal(resource.status, 200);
  assert.equal((await resource.json()).parameters[0].showInitially, true);
}

/**
 * Проверяет права, ограничения тела и одновременную запись двух операций в одной строке БД.
 * @param t - Контекст вложенной проверки.
 * @param pool - Соединение с временной схемой теста.
 * @param projectId - Тестовый проект.
 * @param collectionId - ID предварительно импортированной коллекции.
 */
export async function assertVisibleFieldsHttp(t, pool, projectId, collectionId) {
  /** Таймеры обслуживания кэша и пула запускаются при импорте production-маршрутов. */
  t.mock.timers.enable({ apis: ['setInterval'] });
  const { registerApiCollectionRoutes } = await import('./routes.ts');
  t.mock.timers.reset();
  const { requireApiAuth } = await import('../middleware/requireApiAuth.ts');
  await pool.query('CREATE TABLE project_collaborators (LIKE public.project_collaborators INCLUDING ALL)');
  await pool.query('UPDATE bot_projects SET owner_id=101 WHERE id=$1', [projectId]);
  await pool.query('INSERT INTO project_collaborators(project_id,user_id) VALUES($1,102)', [projectId]);
  const app = express();
  /** Ограничивает обращения к локальному HTTP-серверу по образцу основного маршрута. */
  app.use(rateLimit({ windowMs: 60_000, limit: 1800, standardHeaders: 'draft-7', legacyHeaders: false }));
  app.use(createRequestBodyParsers());
  app.use('/api', (req, _res, next) => {
    if (req.get('test-user')) req.user = { id: Number(req.get('test-user')) };
    req.agentScopes = req.get('test-scopes');
    next();
  }, requireApiAuth);
  registerApiCollectionRoutes(app, (_req, _res, next) => next());
  const server = app.listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(() => new Promise(resolve => server.close(resolve)));
  const origin = 'http://127.0.0.1:' + server.address().port;
  await t.test('Импорт коллекции с настройками учитывает право записи токена', () => assertImportAccess(origin, pool));
  const base = origin + '/api/projects/' + projectId + '/api-collections/' + collectionId + '/operation/visible-fields';
  const query = { in: 'query', name: 'token' };
  const header = { in: 'header', name: 'X-Trace' };
  const owner = { 'test-user': '101' };
  const editor = { 'test-user': '102', 'test-scopes': 'read,write' };
  /** Отправляет тело с заданным методом OpenAPI и идентичностью пользователя теста. */
  const put = (verb, body, identity = owner, type = 'application/json', url = base) =>
    fetch(url + '?path=%2Fstock&method=' + verb, {
      method: 'PUT', headers: { 'Content-Type': type, ...identity }, body,
    });
  /** Считывает номер версии PostgreSQL, чтобы обнаружить даже запись прежнего значения. */
  const version = async () => (await pool.query(
    'SELECT xmin::text AS v FROM project_api_collections WHERE project_id=$1 AND id=$2', [projectId, collectionId])).rows[0].v;
  const start = await version();
  const clear = '{"fields":[]}';
  assert.equal((await put('GET', '[', {})).status, 401);
  assert.equal((await put('GET', '[', { 'test-user': '103' })).status, 403);
  for (const scope of ['read', 'bot_manager', 'read,overwrite']) {
    const denied = await put('GET', '[', { ...owner, 'test-scopes': scope });
    assert.equal(denied.status, 403);
    assert.equal((await denied.json()).code, 'AGENT_WRITE_REQUIRED');
  }
  assert.equal((await put('GET', clear, owner, 'text/plain')).status, 415);
  assert.equal((await put('GET', '[', owner)).status, 400);
  assert.equal((await put('GET', Buffer.from([255]))).status, 400);
  assert.equal((await put('GET', ' '.repeat(MAX_SPEC_BYTES + 1))).status, 413);
  for (const invalid of [{ visibleFields: [] }, { fields: [], extra: true }, { fields: {} },
    { fields: [{ in: 'query', name: 'unlisted' }] }, { fields: [query, query] },
    { fields: [{ ...query, value: 'sample' }] }]) {
    const result = await put('GET', JSON.stringify(invalid));
    assert.equal(result.status, 422);
    assert.equal((await result.json()).code, 'INVALID_VISIBLE_FIELDS');
  }
  assert.equal((await put('INVALID', clear)).status, 400);
  assert.equal((await put('DELETE', clear)).status, 404);
  const absent = base.replace(collectionId, '00000000-0000-0000-0000-000000000001');
  assert.equal((await put('GET', clear, owner, 'application/json', absent)).status, 404);
  assert.equal(await version(), start);
  const writes = await Promise.all([
    put('GET', JSON.stringify({ fields: [query] }), owner),
    put('POST', JSON.stringify({ fields: [header] }), editor),
  ]);
  for (const response of writes) {
    assert.equal(response.status, 200);
    assert.equal((await response.json()).parameters.filter(field => field.showInitially).length, 1);
  }
  const saved = await version();
  assert.notEqual(saved, start);
  assert.equal((await put('GET', JSON.stringify({ fields: [query] }))).status, 200);
  assert.equal(await version(), saved);
  const cleared = await put('GET', clear);
  assert.equal((await cleared.json()).parameters.some(field => field.showInitially), false);
  assert.equal((await put('GET', JSON.stringify({ fields: [query] }))).status, 200);
}
