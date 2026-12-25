/** @fileoverview Проверки офлайн сборки, реальных схем новых таблиц и полноты ссылок OpenAPI. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { buildOfflineDocument } from './build-offline-document';
import { auditDocument } from './audit-document';
import { build } from 'esbuild';
import { sourceRouteCandidates } from './source-route-candidates';
import path from 'node:path';
import { reviewDynamicRoutes } from './review-dynamic-routes';

test('Офлайн сборка не импортирует маршруты, БД, хранилище или Redis', async () => {
  const result = await build({ entryPoints: ['lib/api-docs/build-offline-document.ts'], bundle: true,
    platform: 'node', packages: 'external', write: false, metafile: true });
  const forbidden = Object.keys(result.metafile.inputs).filter(file => /server\/(database|storages|redis|routes)\//.test(file));
  assert.deepEqual(forbidden, []);
  const networkDrivers = Object.values(result.metafile.outputs).flatMap(output => output.imports)
    .filter(entry => /^(pg|ioredis|redis|undici|express)(\/|$)/.test(entry.path));
  assert.deepEqual(networkDrivers, []);
});

test('Офлайн документ имеет уникальные ID и разрешённые локальные ссылки', () => {
  const report = auditDocument(buildOfflineDocument());
  assert.deepEqual(report.unresolvedRefs, []);
  assert.deepEqual(report.missingSecuritySchemes, []);
  assert.deepEqual(report.duplicateIds, []);
  assert.deepEqual(report.missingIds, []);
});

test('Каждый объявленный ответ имеет схему либо явно отмеченное отсутствие тела', () => {
  const report = auditDocument(buildOfflineDocument());
  assert.deepEqual(report.missingResponses, []);
  /** Ровно эти обработчики явно завершают ошибку без тела через end(). */
  const empty = [
    'GET /api/media/s3-proxy/{configId}/* → 502',
    'GET /api/bot/tokens/{tokenId}/users/{userId}/photo → 416',
    ...[400, 401].map(code => `POST /api/runtime/media/invoice-link → ${code}`),
    ...[403, 404, 422, 503].map(code => `GET /api/runtime/media/invoice/{projectId}/{mediaId} → ${code}`),
    ...[400, 404, 422, 500, 503].map(code =>
      `GET /api/projects/{projectId}/dialog-profiles/{userId}/content/media/{mediaId} → ${code}`),
  ];
  assert.deepEqual(report.intentionalBodylessResponses.sort(), empty.sort());
});

test('Фото, импорт, медиазагрузка и перезапуск сохраняют форматы реальных обработчиков', () => {
  const { paths } = buildOfflineDocument({ paths: {
    '/api/projects/{id}/tokens/{tokenId}': { put: { operationId: 'put_api_projects_id_tokens_tokenId_53fe45ccefb18209' } },
  } });
  /** Один физический URL должен иметь единственное имя переменной проекта при всех методах. */
  const templates = Object.keys(paths).map(path => path.replace(/\{[^}]+\}/g, '{}'));
  assert.equal(new Set(templates).size, templates.length);
  const token = paths['/api/projects/{projectId}/tokens/{tokenId}'];
  assert.equal(token.put.operationId, 'put_api_projects_id_tokens_tokenId_53fe45ccefb18209');
  assert.ok(token.delete);
  const photo = paths['/api/bot/tokens/{tokenId}/users/{userId}/photo'].get.responses;
  assert.equal(photo[206].content['application/octet-stream'].schema.format, 'binary');
  assert.equal(photo[416].content, undefined);
  assert.ok(photo[429].content['application/json'].schema.properties.code);
  const incoming = paths['/api/runtime/media/incoming-photo'].post;
  assert.equal(incoming.requestBody.content['image/jpeg'].schema.format, 'binary');
  assert.ok(incoming.responses[413].content['application/json'].schema);
  assert.deepEqual(incoming.security, [{ mediaRuntimeBearer: [] }]);
  assert.deepEqual(paths['/api/runtime/media/invoice/{projectId}/{mediaId}'].get.security, []);
  const users = paths['/api/projects/{projectId}/users/import'].post;
  assert.equal(users.requestBody.content['application/json'].schema.properties.users.maxItems, 10000);
  const accounts = '/api/projects/{projectId}/telegram-accounts';
  const migrate = paths[accounts + '/migration/apply'].post.requestBody.content['application/json'];
  assert.equal(migrate.schema.properties.groupId.maximum, 2_147_483_647);
  const assign = paths[accounts + '/{accountId}/bots'].put.requestBody.content['application/json'];
  assert.equal(assign.schema.properties.botIds.items.maximum, 2_147_483_647);
  const schedule = paths['/api/projects/{projectId}/check-schedule'];
  assert.ok(schedule.get.responses[200]);
  assert.ok(schedule.put.requestBody.content['application/json'].schema.properties.every);
  const checks = paths['/api/projects/{projectId}/telegram-bot-checks'].post.responses[200].content;
  assert.ok(checks['application/x-ndjson'].schema.properties.result);
  assert.ok(checks['application/json'].schema.properties.items);
  assert.ok(paths['/api/projects/{id}/bot/restart-all/jobs'].post.responses[202]);
});
test('Новые операции таблиц документируют вход, успешную запись и ошибки', () => {
  const document = buildOfflineDocument();
  for (const [path, method] of [
    ['/api/projects/{id}/tables/{tableId}/cells/edit', 'post'],
    ['/api/projects/{id}/tables/{tableId}/columns/{columnId}/settings', 'put'],
  ]) {
    const operation = document.paths[path][method];
    assert.ok(operation.requestBody);
    assert.ok(operation.responses['200'].content['application/json'].schema);
    assert.ok(operation.responses['400'].content['application/json'].schema);
    assert.ok(operation.responses['404'].content['application/json'].schema);
  }
});
test('Офлайн генерация явно сохраняет непроверенные runtime-only операции', () => {
  const document = buildOfflineDocument({ paths: { '/api/legacy-only': { get: { responses: { 200: { description: 'Старый ответ' } } } } } });
  assert.equal(document.paths['/api/legacy-only'].get['x-offline-unverified'], true);
  assert.ok(document.paths['/api/legacy-only'].get.operationId);
  assert.ok(auditDocument(document).missingResponses.includes('GET /api/legacy-only → 200'));
});

test('Каждый статически разрешённый API-маршрут имеет контракт; динамические mounts не выдаются за проверенные', () => {
  const document = buildOfflineDocument();
  const candidates = sourceRouteCandidates(path.join(process.cwd(), 'server'));
  const missing = candidates.filter(candidate => candidate.resolvedPath?.startsWith('/api/')
    && !['USE', 'ALL', 'HEAD'].includes(candidate.method)
    && !document.paths[candidate.resolvedPath]?.[candidate.method.toLowerCase()]);
  assert.deepEqual(missing, []);
  assert.ok(candidates.some(candidate => candidate.resolvedPath === '/api/projects/{id}/tables/{tableId}/cells/edit'));
  assert.deepEqual(reviewDynamicRoutes(candidates, document.paths).unresolved, []);
});

test('Аудит действительно обнаруживает сломанные ссылки, дубли ID и ответы без схем', () => {
  const report = auditDocument({ paths: {
    '/one': { get: { operationId: 'duplicate', security: [{ removedAuth: [] }], responses: { 200: { description: 'Нет схемы' } } } },
    '/two': { post: { operationId: 'duplicate', responses: { 201: { content: { 'application/json': { schema: { $ref: '#/components/schemas/Missing' } } } } } } },
  } });
  assert.deepEqual(report.duplicateIds, ['duplicate']);
  assert.deepEqual(report.missingSecuritySchemes, ['GET /one: removedAuth']);
  assert.deepEqual(report.unresolvedRefs, ['#/components/schemas/Missing']);
  assert.deepEqual(report.missingResponses, ['GET /one → 200']);
});
