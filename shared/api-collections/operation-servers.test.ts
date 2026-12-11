/** @fileoverview Проверка справки по переменным пути выбранного сервера коллекции. */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { resolveOperationTemplate } from './operation-template';
import { parseOpenApi } from './parser';

/** Собирает очищенный документ из фрагментов так же, как при импорте коллекции. */
function document(servers: unknown[], paths: Record<string, unknown> = { '/sendMessage': { post: {} } }) {
  return parseOpenApi(JSON.stringify({ openapi: '3.1.0', info: { title: 'Telegram Bot API', version: '1' }, servers, paths })).document;
}

test('Для sendMessage описание Bot Token берётся из пути сервера без фиктивного параметра операции', () => {
  const doc = document([{ url: 'https://api.telegram.org/bot{token}', variables: {
    token: { default: 'закрытое-значение', enum: ['закрытое-значение'], description: 'Bot Token' },
  } }], { '/sendMessage': { post: { parameters: [{ in: 'query', name: 'text', schema: { type: 'string' } }] } } });
  const op = resolveOperationTemplate(doc, '/sendMessage', 'POST')!;
  assert.deepEqual(op.serverPathParameters, [{ name: 'token', description: 'Bot Token' }]);
  assert.deepEqual(op.parameters.map(field => field.in), ['query']);
  assert.doesNotMatch(JSON.stringify(op), /закрытое-значение/);
});

test('Подсказки принадлежат только первому серверу ближайшего уровня и его пути', () => {
  const variables = Object.fromEntries(['host', 'group', 'id', 'filter', 'fragment', 'unused'].map(name =>
    [name, { default: '', description: name.toUpperCase() }]));
  const local = { url: '//{host}.example.test/{group}/{id}/{group}?query={filter}#{fragment}', variables };
  const root = { url: '/bot{token}', variables: { token: { description: 'Корневой сервер' } } };
  const doc = document([root], {
    '/one': { servers: [local], get: {}, put: { servers: [] }, post: { servers: [
      { url: '/{id}', variables: { id: { description: '  ' } } }, local,
    ] } }, '/two': { get: {} },
  });
  assert.deepEqual(resolveOperationTemplate(doc, '/one', 'get')?.serverPathParameters, [
    { name: 'group', description: 'GROUP' }, { name: 'id', description: 'ID' },
  ]);
  assert.equal(resolveOperationTemplate(doc, '/one', 'put')?.serverPathParameters, undefined);
  assert.equal(resolveOperationTemplate(doc, '/one', 'post')?.serverPathParameters, undefined);
  assert.deepEqual(resolveOperationTemplate(doc, '/two', 'get')?.serverPathParameters, [
    { name: 'token', description: 'Корневой сервер' },
  ]);
});

test('При совпадении имён собственная справка параметра пути важнее, а пустая допускает справку сервера', () => {
  const server = { url: '/{id}/{section}/{revision}', variables: {
    id: { description: 'Идентификатор сервера' }, section: { description: 'Раздел сервера' }, revision: { default: '' },
  } };
  const doc = document([server], { '/items/{id}/{section}': { get: { parameters: [
    { in: 'path', name: 'id', required: true, description: 'Идентификатор товара' },
    { in: 'path', name: 'section', required: true },
    { in: 'query', name: 'section', description: 'Фильтр запроса' },
  ] } } });
  const op = resolveOperationTemplate(doc, '/items/{id}/{section}', 'get')!;
  assert.equal(op.parameters[0].description, 'Идентификатор товара');
  assert.deepEqual(op.serverPathParameters, [{ name: 'section', description: 'Раздел сервера' }]);
});
