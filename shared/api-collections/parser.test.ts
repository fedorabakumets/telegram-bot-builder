/** @fileoverview Проверка однофайлового импорта, ссылок, переносимости и пределов разборщика OpenAPI. */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { parseOpenApi } from './parser';
import { readOperationParameters } from './parser-operations';
import { CollectionImportError, MAX_SPEC_BYTES } from './types';

/** Готовит минимальное описание с заменяемыми полями. */
function spec(fields: Record<string, unknown> = {}) {
  return { openapi: '3.1.0', info: { title: 'Склад', version: '1' }, paths: { '/stock': { get: {} } }, ...fields };
}

/** Проверяет статус и при наличии указатель, не привязывая тест к тексту перевода. */
function rejects(input: unknown, status: number, pointer?: string) {
  assert.throws(() => parseOpenApi(JSON.stringify(input)), error =>
    error instanceof CollectionImportError && error.status === status && (pointer === undefined || error.pointer === pointer));
}

test('Счётчик операций не включает параметры и служебные поля, а путь заменяет отсутствующее имя', () => {
  const parsed = parseOpenApi(JSON.stringify(spec({ openapi: '3.0.4',
    paths: { '/v1': { summary: 'Раздел', parameters: [], post: {}, get: { summary: 'Читать' } }, 'x-tool': { get: {} } },
    webhooks: { inbound: { post: {} } },
  })));
  assert.equal(parsed.operationCount, 2);
  assert.deepEqual(parsed.operations, [{ method: 'GET', path: '/v1', summary: 'Читать' }, { method: 'POST', path: '/v1' }]);
});

test('Локальные ссылки и экранированные ключи переживают повторный импорт с рекурсивной моделью', () => {
  const p = { name: 'id', in: 'path', required: true, schema: { type: 'string' } };
  const path = { parameters: [p, { ...p, in: 'query' }], post: {
    parameters: [{ $ref: '#/components/parameters/p~1x~0' }],
    requestBody: { content: { 'application/json': { schema: { $ref: '#/components/schemas/Tree' } } } },
  } };
  const doc = spec({ paths: { '/a/{id}': { $ref: '#/components/pathItems/Stock' } }, components: {
    pathItems: { Stock: path }, parameters: { 'p/x~': { ...p, description: 'Переопределён' } },
    schemas: { Tree: { type: 'object', properties: { child: { $ref: '#/components/schemas/%54ree' } } } },
  } });
  const a = parseOpenApi(JSON.stringify(doc));
  const b = parseOpenApi(JSON.stringify(a.document));
  assert.deepEqual(a, b);
  const params = readOperationParameters(b.document, '/a/{id}', 'POST');
  assert.equal(params.length, 2);
  assert.deepEqual(params.map(x => [x.in, x.description]), [['path','Переопределён'], ['query',undefined]]);
});

test('Неразрешённые ссылки, неподдерживаемые форматы и циклические ссылки путей отклоняются', () => {
  for (const ref of ['https://example.org/ref', './parts.json', '#/components/missing', '#/constructor', '#/bad~2']) {
    rejects(spec({ paths: { '/a': { $ref: ref } } }), 422, '/paths/~1a/$ref');
  }
  rejects(spec({ paths: { '/a': { $ref: '#/paths/~1a' } } }), 422);
  rejects(spec({ openapi: '2.0' }), 422, '/openapi');
  rejects(spec({ paths: {} }), 422, '/paths');
  assert.throws(() => parseOpenApi('{'), (e: unknown) => e instanceof CollectionImportError && e.status === 400);
});

test('Число операций и байты UTF-8 проверяются с включительной границей', () => {
  const paths = Object.fromEntries(Array.from({ length: 2000 }, (_, i) => ['/r' + i, { get: {} }]));
  assert.equal(parseOpenApi(JSON.stringify(spec({ paths }))).operationCount, 2000);
  paths['/last'] = { get: {} };
  rejects(spec({ paths }), 422);
  const base = JSON.stringify(spec({ info: { title: 'Я', version: '1' } }));
  const exact = base + ' '.repeat(MAX_SPEC_BYTES - new TextEncoder().encode(base).length);
  assert.equal(parseOpenApi(exact).operationCount, 1);
  assert.throws(() => parseOpenApi(exact + ' '), (e: unknown) => e instanceof CollectionImportError && e.status === 413);
});

test('Глубина и число узлов проверяются даже в игнорируемом расширении', () => {
  let branch: unknown = 1;
  for (let i = 0; i < 62; i++) branch = [branch];
  assert.equal(parseOpenApi(JSON.stringify(spec({ 'x-extra': branch }))).operationCount, 1);
  rejects(spec({ 'x-extra': [branch] }), 422);
  rejects(spec({ 'x-extra': Array(100_000).fill(1) }), 422);
});

test('Образцы и значения авторизации исключаются из документа и не попадают в сообщения', () => {
  const secret = 'тестовый-секрет';
  const parsed = parseOpenApi(JSON.stringify(spec({
    servers: [{ url: '/bot{token}', variables: { token: { default: secret, enum: [secret] } } }],
    paths: { '/info': { get: { parameters: [{ in: 'header', name: 'Authorization', schema: { type: 'string',
      default: secret, enum: [secret] }, example: secret, examples: { saved: { value: secret } } }] } } },
    components: { schemas: { Shape: { properties: { default: { type: 'string' }, examples: { type: 'array' } } } } },
  })));
  assert.ok(!JSON.stringify(parsed).includes(secret));
  assert.ok(JSON.stringify(parsed.document).includes('"default":{"type":"string"}'));
  assert.ok(JSON.stringify(parsed.document).includes('"examples":{"type":"array"}'));
  for (const url of ['https://login:password@example.org', '/data?api_key=sample', 'file:///cache']) {
    rejects(spec({ servers: [{url}] }), 422, '/servers/0/url');
  }
});
