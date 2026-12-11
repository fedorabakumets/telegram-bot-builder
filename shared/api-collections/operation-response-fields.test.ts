/** @fileoverview Проверка описаний вложенных полей ответа HTTP из схем OpenAPI. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { resolveOperationTemplate } from './operation-template';

test('различает схемы статусов и разрешает ссылки в ответах и элементах массива', () => {
  const document = { openapi: '3.1.0', paths: { '/bots': { post: { responses: {
    '200': { $ref: '#/components/responses/Bots' },
    '400': { content: { 'application/json': { schema: { properties: {
      result: { description: 'Причина ошибки' },
    } } } } },
  } } } }, components: {
    responses: { Bots: { content: { 'application/json': { schema: { properties: {
      result: { type: 'array', items: { $ref: '#/components/schemas/Bot' } },
    } } } } } },
    schemas: { Bot: { properties: {
      id: { type: 'integer', description: 'Идентификатор бота' },
      nested: { $ref: '#/components/schemas/Bot' },
    } } },
  } };
  const guide = resolveOperationTemplate(document, '/bots', 'POST');
  assert.deepEqual(guide?.responseFieldDescriptions, {
    '200': { '["result",null,"id"]': 'Идентификатор бота' },
    '400': { '["result"]': 'Причина ошибки' },
  });
});
