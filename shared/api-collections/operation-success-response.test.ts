/** @fileoverview Проверка справки об успешном ответе, локальных ссылок и границ выдаваемых данных. */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { parseOpenApi } from './parser';
import { resolveOperationTemplate } from './operation-template';

/**
 * Читает подсказку тем же путём, что и карточка операции после импорта.
 * @param responses - Описания статусов и содержимого.
 * @param components - Локальные общие определения.
 * @param method - HTTP-метод.
 * @returns Необязательная подсказка к сохранению ответа.
 */
function success(responses: object, components: object = {}, method = 'GET') {
  const raw = { openapi: '3.1.1', info: { title: 'Заказы', version: '1' },
    paths: { '/item': { [method.toLowerCase()]: { responses } } }, components };
  const { document } = parseOpenApi(JSON.stringify(raw));
  return resolveOperationTemplate(document, '/item', method)!.successResponse;
}

test('Выбираются 200, остальные явные 2xx и затем 2XX; default и ошибки не считаются успехом', () => {
  assert.deepEqual(success({ '2XX': {}, '201': {}, '299': {}, '200': { description: 'Готово' } }), { status: '200', description: 'Готово' });
  assert.deepEqual(success({ '2XX': {}, '204': {}, '201': {} }), { status: '201' });
  assert.deepEqual(success({ default: {}, '2XX': {} }), { status: '2XX' });
  assert.equal(success({ default: {}, '2000': {}, '4XX': {}, '400': {} }), undefined);
  assert.deepEqual(success({ '200': { $ref: '#/components/responses/Loop' }, '201': {} },
    { responses: { Loop: { $ref: '#/components/responses/Loop' } } }), { status: '201' });
});

test('Локальные ссылки и allOf дают до пяти имён без writeOnly, значений схемы и вложенных данных', () => {
  const content = { 'text/plain': {}, 'application/vnd.order+json': { schema: { $ref: '#/components/schemas/Order' } } };
  const components = {
    responses: { Item: { description: 'Общее описание', content } },
    schemas: {
      Hidden: { writeOnly: true },
      Base: { properties: {
        id: { type: 'integer', readOnly: true }, privateCode: { type: 'string' },
        status: { type: 'string', enum: ['СЕКРЕТНЫЙ_ПРИМЕР'] }, nested: { properties: { deep: { type: 'string' } } },
      } },
      Order: { allOf: [{ $ref: '#/components/schemas/Base' }, { properties: {
        privateCode: { allOf: [{ $ref: '#/components/schemas/Hidden' }] }, rate: {}, flags: {}, last: {},
      } }, { $ref: '#/components/schemas/Order' }] },
    },
  };
  const result = success({ '200': { $ref: '#/components/responses/Item', description: 'Карточка заказа' } }, components);
  assert.deepEqual(result, { status: '200', description: 'Карточка заказа', mediaType: 'application/vnd.order+json',
    fields: ['id', 'status', 'nested', 'rate', 'flags'] });
});

test('Для 204, 205 и HEAD описания тела не выдаются, для текста и массивов остаётся лишь формат', () => {
  const content = { 'application/json': { schema: { type: 'array', items: { properties: { inner: {} } } } } };
  for (const [status, method] of [['204', 'DELETE'], ['205', 'POST'], ['200', 'HEAD']]) {
    assert.deepEqual(success({ [status]: { description: 'Готово', content } }, {}, method), { status, description: 'Готово' });
  }
  assert.deepEqual(success({ '200': { content } }), { status: '200', mediaType: 'application/json' });
  assert.deepEqual(success({ '200': { content: { 'text/plain': { example: 'только образец' } } } }), { status: '200', mediaType: 'text/plain' });
});

test('Длинные описания и разветвлённые композиции не увеличивают подсказку', () => {
  const schema = { properties: { id: {} }, allOf: Array.from({ length: 4200 }, () => ({})) };
  const result = success({ '200': { description: 'д'.repeat(10_000), content: { 'application/json': { schema } } } });
  assert.deepEqual(result, { status: '200', description: 'д'.repeat(255) + '…', mediaType: 'application/json' });
});
