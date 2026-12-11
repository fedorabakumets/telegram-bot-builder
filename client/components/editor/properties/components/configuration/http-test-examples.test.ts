/** @fileoverview Проверка переноса публичных примеров из импортированного OpenAPI в тестовый JSON. */
import { expect, it } from 'vitest';
import { parseOpenApi } from '@shared/api-collections/parser';
import { resolveOperationTemplate } from '@shared/api-collections/operation-template';
import { nodeSchema } from '@shared/schema/tables/node-schema';
import { httpTestExamples } from './http-test-examples';

it('сохраняет типы примеров и не заполняет секреты, пропущенные параметры и литералы', () => {
  const document = parseOpenApi(JSON.stringify({
    openapi: '3.1.0', info: { title: 'Погода', version: '1' },
    paths: { '/weather': { post: { parameters: [
      { in: 'query', name: 'q', schema: { type: 'string', examples: ['Казань'] } },
      { in: 'query', name: 'page', schema: { type: 'integer' }, examples: { demo: { value: 1 } } },
      { in: 'query', name: 'key', example: 'секрет', schema: { type: 'string' } },
      { in: 'query', name: 'limit', example: 10, schema: { type: 'integer' } },
    ], requestBody: { content: { 'application/json': { schema: { type: 'object', properties: {
      active: { type: 'boolean', example: false },
    } } } } }, responses: { '200': { description: 'Готово' } } } } },
  })).document;
  const guide = resolveOperationTemplate(document, '/weather', 'post');
  const { data } = nodeSchema.parse({ id: 'check', type: 'http_request', position: { x: 0, y: 0 }, data: {
    httpRequestUrl: 'https://weather.example/weather?q={city}&page={page}&key={key}&limit={limit}',
    httpRequestMethod: 'POST',
    httpRequestOmittedParameters: [{ in: 'query', name: 'limit' }],
    httpRequestBody: '{"active":"{enabled}"}',
  } });
  expect(JSON.stringify(document)).not.toContain('секрет');
  expect(JSON.parse(httpTestExamples(data, guide ?? undefined))).toEqual({ city: 'Казань', page: 1, key: null, enabled: false });
});
