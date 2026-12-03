/** @fileoverview Проверка кодов для веток HTTP-ноды на новых и ранее сохранённых описаниях операций. */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { normalizeHttpResponseStatuses, operationResponseStatuses } from './operation-response-statuses';
import { resolveOperationTemplate } from './operation-template';
import { parseOpenApi } from './parser';

test('Одинаковые коды редактора и OpenAPI образуют одну ветку вне зависимости от порядка ввода', () => {
  const statuses = ['5XX', '0', 'default', '404', '404', '2xx', '599', '100', '2XX', '5XX'];
  assert.deepEqual(normalizeHttpResponseStatuses(statuses.values()), ['100', '404', '599', '2XX', '5XX']);
});

test('Выводятся собственные точные статусы и затем диапазоны в порядке возрастания', () => {
  const responses = Object.create({ '418': {} });
  for (const key of ['5XX', '502', '301', '100', '2XX', '204', '599', '1XX', '404', '3XX', '4XX', 'default', '2300',
    '060', '99', '600', '2xx', '6XX', '2X1', '0200', '200 ', '200\n', 'x-provider']) responses[key] = {};
  responses['409'] = null;
  assert.deepEqual(operationResponseStatuses(responses), ['100', '204', '301', '404', '502', '599', '1XX', '2XX', '3XX', '4XX', '5XX']);
  assert.deepEqual(operationResponseStatuses({ '401': { $ref: '#/unknown' } }), ['401']);
  assert.deepEqual(operationResponseStatuses(['200']), []);
});

test('Точечная выдача берёт ответы только своей операции и сохраняет прежнюю подсказку успеха', () => {
  const raw = { openapi: '3.1.0', info: { title: 'Товары', version: '1' },
    components: { responses: { missing: { description: 'Нет товара' } } },
    paths: { '/items': {
      get: { responses: { '4XX': {}, '404': { $ref: '#/components/responses/missing' }, '204': {}, '2XX': {}, default: {} } },
      delete: { responses: { '410': {} } }, post: { responses: { default: {}, 'x-200': {} } }, patch: {},
    } } };
  for (const doc of [raw, parseOpenApi(JSON.stringify(raw)).document]) {
    const get = resolveOperationTemplate(doc, '/items', 'GET');
    assert.deepEqual(get?.responseStatuses, ['204', '404', '2XX', '4XX']);
    assert.deepEqual(get?.successResponse, { status: '204' });
    const remove = resolveOperationTemplate(doc, '/items', 'DELETE');
    assert.deepEqual(remove?.responseStatuses, ['410']);
    assert.equal(remove?.successResponse, undefined);
    for (const method of ['POST', 'PATCH']) {
      const operation = resolveOperationTemplate(doc, '/items', method);
      assert.ok(operation);
      assert.equal('responseStatuses' in operation, false);
    }
  }
});
