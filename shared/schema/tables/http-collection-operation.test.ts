/** @fileoverview Проверка переносимости выбранной операции HTTP-ноды в схемах листов и старых проектов. */
import assert from 'node:assert/strict';
import { it } from 'node:test';
import { HTTP_REQUEST_METHODS } from '../../api-collections/types';
import { botDataSchema, botDataWithSheetsSchema } from './bot-sheets';
import { nodeSchema } from './node-schema';

/** Обычный встроенный HTTP-запрос проекта до появления коллекций. */
const original = { id: 'plain', type: 'http_request', position: { x: 16, y: 8 }, data: { httpRequestUrl: '/manual' } };

it('после сохранения листа восстанавливает шаблон пути, введённые значения и отдельный исполняемый адрес', () => {
  const values = [{ name: 'id', value: 'A/B ?' }, { name: 'zone', value: '{region}' }];
  for (const prefix of ['/', '', '//']) {
    const template = prefix + 'orders/{id}/{zone}';
    const url = 'https://warehouse.invalid' + (prefix || '/') + 'orders/A%2FB%20%3F/{region}?format=json#tab';
    const data = { httpRequestUrl: url, httpRequestPathTemplate: template, httpRequestPathValues: values };
    const project = { activeSheetId: 'one', sheets: [{ id: 'one', name: 'Заказы', nodes: [{ ...original, data }] }] };
    const reopened = botDataWithSheetsSchema.parse(JSON.parse(JSON.stringify(botDataWithSheetsSchema.parse(project))));
    const saved = reopened.sheets[0].nodes[0].data;
    assert.equal(saved.httpRequestUrl, url);
    assert.equal(saved.httpRequestPathTemplate, template);
    assert.deepEqual(saved.httpRequestPathValues, values);
    const reset = JSON.parse(JSON.stringify({ httpRequestPathTemplate: '', httpRequestPathValues: [] }));
    const merged = nodeSchema.parse({ ...original, data: { ...saved, ...reset } }).data;
    assert.equal(merged.httpRequestUrl, url);
    assert.equal(merged.httpRequestPathTemplate, '');
    assert.deepEqual(merged.httpRequestPathValues, []);
  }
  for (const path of ['https://warehouse.invalid/orders/{id}', '/items?q={q}', '/items#about']) {
    assert.equal(nodeSchema.safeParse({ ...original, data: { httpRequestPathTemplate: path } }).success, false);
  }
  const old = nodeSchema.parse(original).data;
  assert.equal(old.httpRequestPathTemplate, undefined);
  assert.equal(old.httpRequestPathValues, undefined);
  assert.equal(old.httpRequestUrl, '/manual');
});

it('после экспорта и открытия лист сохраняет метод и подпись операции коллекции', () => {
  for (const method of HTTP_REQUEST_METHODS) {
    const snapshot = { collectionId: '63f4505d-96a1-4daf-a708-754371cb6148', collectionTitle: 'Склад', method,
      path: '/orders/{id}', operationId: 'findOrder', summary: 'Найти заказ',
      optionalParameters: [{ name: 'filter', in: 'query' }, { name: 'If-Match', in: 'header' }],
      queryParameterHints: [{ name: 'nickname', title: 'Получатель' }, { name: 'customerAccess', sensitive: true }],
      cardParameters: [{ name: 'limit', type: 'integer', title: 'Количество' }, { name: 'available', type: 'boolean' }] };
    const project = { activeSheetId: 'two', sheets: [
      { id: 'one', name: 'Первый', nodes: [original] },
      { id: 'two', name: 'Второй', nodes: [{ ...original, id: 'from_collection', data: {
        httpRequestMethod: method, httpRequestUrl: 'https://warehouse.invalid/orders/{id}', httpCollectionOperation: snapshot,
        httpRequestPreviewParameter: 'limit',
      } }] },
    ] };
    const saved = botDataWithSheetsSchema.parse(project);
    const copy = botDataWithSheetsSchema.parse(JSON.parse(JSON.stringify(saved)));
    assert.equal(copy.activeSheetId, 'two');
    assert.equal(copy.sheets[0].nodes[0].data.httpCollectionOperation, undefined);
    assert.deepEqual(copy.sheets[1].nodes[0].data.httpCollectionOperation, snapshot);
    assert.equal(copy.sheets[1].nodes[0].data.httpRequestMethod, method);
    assert.equal(copy.sheets[1].nodes[0].data.httpRequestPreviewParameter, 'limit');
  }
});

it('читает проекты до появления коллекций и операции без необязательных подписей', () => {
  assert.equal(botDataSchema.parse({ nodes: [original] }).nodes[0].data.httpCollectionOperation, undefined);
  assert.equal(nodeSchema.parse(original).data.httpRequestPreviewParameter, undefined);
  const marker = { collectionTitle: 'API', method: 'HEAD', path: '/' };
  const node = { ...original, data: { httpCollectionOperation: marker } };
  assert.deepEqual(nodeSchema.parse(node).data.httpCollectionOperation, marker);
  assert.equal(nodeSchema.parse({ ...node, data: { ...node.data, httpRequestPreviewParameter: '' } }).data.httpRequestPreviewParameter, '');
  for (const bad of [{ method: 'UNKNOWN' }, { path: '/private?key=hidden' }, { path: '/orders#part' }, { collectionTitle: '' },
    { optionalParameters: [{ name: 'id', in: 'cookie' }] }, { cardParameters: [{ name: 'token', type: 'string' }] }]) {
    assert.equal(nodeSchema.safeParse({ ...node, data: { httpCollectionOperation: { ...marker, ...bad } } }).success, false);
  }
});

it('снимок сохраняет только метаданные query-полей, а значения остаются в настройках запроса', () => {
  const marker = { collectionTitle: 'Склад', method: 'GET', path: '/search' };
  const hints = [{ name: 'X-Id', title: 'Идентификатор' }, { name: 'Lookup', sensitive: true }];
  const query = JSON.stringify([{ key: 'Lookup', value: 'sample' }, { key: 'X-Id', value: 'client-12' }]);
  const node = { ...original, data: { httpRequestQueryParams: query, httpCollectionOperation: { ...marker,
    queryParameterHints: hints.map(hint => ({ ...hint, value: 'избыточное поле' })) } } };
  const saved = nodeSchema.parse(JSON.parse(JSON.stringify(node)));
  assert.deepEqual(saved.data.httpCollectionOperation, { ...marker, queryParameterHints: hints });
  assert.equal(saved.data.httpRequestQueryParams, query);
  for (const bad of [{ name: '' }, { name: 'Lookup', sensitive: 'true' }]) {
    assert.equal(nodeSchema.safeParse({ ...node, data: { httpCollectionOperation: { ...marker, queryParameterHints: [bad] } } }).success, false);
  }
});
