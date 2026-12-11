/** @fileoverview Проверка переноса очищенного описания OpenAPI в поля штатной HTTP-ноды. */
import { expect, it } from 'vitest';
import { parseOpenApi } from '@shared/api-collections/parser';
import { resolveOperationTemplate } from '@shared/api-collections/operation-template';
import { HTTP_REQUEST_METHODS, type CollectionMeta } from '@shared/api-collections/types';
import { buildCollectionComponent, operationTemplateWarnings } from './operation-template';

const collection: CollectionMeta = { id: 'stock', title: 'Склад', apiVersion: '1', openapiVersion: '3.1.0', operationCount: 1, createdAt: '' };
const path = '/items/{id}';
const spec = {
  openapi: '3.1.0', info: { title: 'Склад', version: '1' },
  servers: [{ url: 'https://root.test/v1' }],
  paths: { [path]: {
    servers: [{ url: 'https://path.test/v2/' }],
    parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }],
    get: {},
    post: {
      servers: [{ url: 'https://operation.test/v3/?variant={variant}' }], summary: 'Записать товар',
      parameters: [
        { name: 'text', in: 'query', required: true, schema: { type: 'string', default: 'образец' } },
        { name: 'chat_id', in: 'query', schema: { type: 'string' } },
        { name: 'X-Api-Key', in: 'header', required: true, schema: { type: 'string', example: 'закрытое значение' } },
        { name: 'session', in: 'cookie', schema: { type: 'string' } },
      ],
      requestBody: { required: true, content: { 'application/json; charset=utf-8': { schema: {
        type: 'object', required: ['name', 'count'], properties: {
          name: { type: 'string' }, count: { type: 'integer' }, note: { type: 'string' },
        },
      } } } },
    },
  }, '/ping': { get: {} } },
};

it('переносит приоритетный URL, обязательные поля и варианты добавления без примеров и значений ключей', () => {
  const { document } = parseOpenApi(JSON.stringify(spec));
  const template = resolveOperationTemplate(document, path, 'POST')!;
  const component = buildCollectionComponent(collection, template);
  expect(component.type).toBe('http_request');
  expect(component.name).toBe('Записать товар');
  const data = component.defaultData;
  expect(data.httpRequestUrl).toBe('https://operation.test/v3/items/{id}?variant={variant}');
  expect(data.httpCollectionOperation).toEqual({ collectionId: collection.id, collectionTitle: 'Склад', method: 'POST', path, summary: 'Записать товар',
    optionalParameters: [{ name: 'chat_id', in: 'query' }] });
  expect(JSON.parse(data.httpRequestHeaders)).toEqual({ 'X-Api-Key': '' });
  expect(JSON.parse(data.httpRequestQueryParams)).toEqual([{ key: 'text', value: '' }]);
  expect(JSON.parse(data.httpRequestBody)).toEqual({ name: '', count: null });
  expect(operationTemplateWarnings(template).join(' ')).toContain('Cookie');
  expect(fetch).not.toHaveBeenCalled();
});

it('выбирает сервер пути, затем корневой, оставляет относительный адрес для ручного заполнения', () => {
  const { document } = parseOpenApi(JSON.stringify(spec));
  expect(buildCollectionComponent(collection, resolveOperationTemplate(document, path, 'GET')!).defaultData.httpRequestUrl)
    .toBe('https://path.test/v2/items/{id}');
  const template = resolveOperationTemplate(document, '/ping', 'GET')!;
  expect(buildCollectionComponent(collection, template).defaultData.httpRequestUrl).toBe('https://root.test/v1/ping');
  const relative = { ...template, servers: ['/local'] };
  expect(buildCollectionComponent(collection, relative).defaultData.httpRequestUrl).toBe('/local/ping');
  expect(operationTemplateWarnings(relative).join(' ')).toContain('полным URL');
});

it.each(HTTP_REQUEST_METHODS)('оставляет метод %s в настройках и в подписи', method => {
  const component = buildCollectionComponent(collection, { method, path: '/ping', parameters: [], servers: [] });
  expect(component.name).toBe(method + ' /ping');
  expect(component.defaultData.httpRequestMethod).toBe(method);
  expect(component.defaultData.httpCollectionOperation.method).toBe(method);
});
