/** @fileoverview Проверка HTTP-контракта выбора операции и ограничения чтения по проекту и коллекции. */
import assert from 'node:assert/strict';
import { once } from 'node:events';
import test from 'node:test';
import express from 'express';
import { parseOpenApi } from '../../shared/api-collections/parser.ts';
import { createOperationHandler } from './operation-handler.ts';
import { mayLogApiResponse } from '../utils/api-log-policy.ts';
import { operationTemplate } from '../swagger/schemas/api-collection-operation.ts';

test('Шаблон возвращается только для запрошенных проекта, коллекции, пути и метода', async t => {
  const document = parseOpenApi(JSON.stringify({
    openapi: '3.1.0', info: { title: 'Записи', version: '1' },
    servers: [{ url: 'https://example.test' }],
    paths: {
      '/items/{id}': { get: { operationId: 'readItem',
        externalDocs: { description: 'Справка по записям', url: 'https://docs.example.test/records#read' }, parameters: [
        { name: 'id', in: 'path', required: true, description: 'Номер записи', schema: { type: 'string' } },
        { name: 'lang', in: 'query', schema: { type: 'string', description: 'Язык ответа' } },
        { name: 'X-Region', in: 'header', required: true, description: 'Регион', schema: { type: 'string' } },
      ], responses: { '200': { description: 'Готово' }, '400': { description: 'Проверьте номер записи' } } } },
      '/other': { get: { operationId: 'otherOperation', responses: {} } },
      '/update': { post: { requestBody: { required: true, description: 'Параметры обновления', content: {
        'application/json': { schema: { type: 'object', properties: { overwrite: { type: 'boolean' }, reason: { type: 'string' } },
          if: { required: ['overwrite'], properties: { overwrite: { const: true } } }, then: { required: ['reason'] } } },
      } } } },
    },
  })).document;
  const collectionId = 'c1134dbe-0dd0-48d0-81d1-e18541149a42';
  const reads = [];
  const app = express();
  app.get('/api/projects/:id/api-collections/:collectionId/operation', createOperationHandler(async (projectId, id) => {
    reads.push([projectId, id]);
    return projectId === 7 && id === collectionId ? document : null;
  }));
  const server = app.listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(() => new Promise(resolve => server.close(resolve)));
  const origin = 'http://127.0.0.1:' + server.address().port;
  const path = '/api/projects/7/api-collections/' + collectionId + '/operation';
  const query = '?' + new URLSearchParams({ method: 'get', path: '/items/{id}' });
  assert.equal(mayLogApiResponse(path), false);
  for (const invalid of ['', '?method=GET', '?method=GET&method=POST&path=/items',
    '?method=GET&path=/items&path=/other', '?method=GET&path=relative', '?method=UNKNOWN&path=/items']) {
    const response = await fetch(origin + path + invalid);
    assert.equal(response.status, 400);
    assert.equal((await response.json()).code, 'INVALID_OPERATION_QUERY');
  }
  assert.deepEqual(reads, []);
  const success = await fetch(origin + path + query);
  assert.equal(success.status, 200);
  const template = await success.json();
  assert.deepEqual(reads, [[7, collectionId]]);
  assert.equal(template.method, 'GET');
  assert.equal(template.path, '/items/{id}');
  assert.equal(template.operationId, 'readItem');
  assert.equal(template.documentationUrl, 'https://docs.example.test/records#read');
  assert.equal(template.documentationDescription, 'Справка по записям');
  /** Панель и холст получают авторский текст ошибки прямо из HTTP-ответа конструктора. */
  assert.deepEqual(template.responseDescriptions, { '200': 'Готово', '400': 'Проверьте номер записи' });
  assert.deepEqual(operationTemplate.parse(template), template);
  assert.deepEqual(template.parameters.map(({ in: location, name, required, description }) =>
    [location, name, required, description]), [
    ['path', 'id', true, 'Номер записи'], ['query', 'lang', false, 'Язык ответа'], ['header', 'X-Region', true, 'Регион'],
  ]);
  assert.equal(template.document, undefined);
  assert.equal(template.paths, undefined);
  assert.ok(!JSON.stringify(template).includes('otherOperation'));
  const bodyResponse = await fetch(origin + path + '?method=POST&path=/update');
  assert.equal(bodyResponse.status, 200);
  const bodyTemplate = await bodyResponse.json();
  assert.equal(Object.hasOwn(bodyTemplate, 'documentationUrl'), false);
  assert.equal(Object.hasOwn(bodyTemplate, 'documentationDescription'), false);
  assert.deepEqual(operationTemplate.parse(bodyTemplate), bodyTemplate);
  assert.equal(bodyTemplate.requestBody.description, 'Параметры обновления');
  assert.deepEqual(bodyTemplate.requestBody.requiredRules, [{ field: 'overwrite', equals: true,
    matchesWhenMissing: false, thenRequired: ['reason'], elseRequired: [] }]);
  const missing = await fetch(origin + path + '?method=POST&path=/other');
  assert.equal(missing.status, 404);
  assert.equal((await missing.json()).code, 'OPERATION_NOT_FOUND');
  const foreign = await fetch(origin + path.replace('/7/', '/8/') + query);
  assert.equal(foreign.status, 404);
  assert.equal((await foreign.json()).code, 'COLLECTION_NOT_FOUND');
});
