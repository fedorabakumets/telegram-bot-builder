/** @fileoverview Проверка импорта, точечного изменения и переносимости начальных полей операции. */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { parseOpenApi } from './parser';
import { resolveOperationTemplate } from './operation-template';
import { updateOperationVisibleFields } from './operation-visibility';
import { VISIBLE_FIELDS_EXTENSION } from './operation-fields';
import { CollectionImportError, MAX_SPEC_BYTES, MAX_VISIBLE_FIELDS } from './types';

/** Условный публичный API с общими для нескольких маршрутов определениями. */
function example(value?: unknown) {
  const operation = { parameters: [
    { $ref: '#/components/parameters/Text' }, { in: 'header', name: 'X-Region', required: false },
  ], ...(value === undefined ? {} : { [VISIBLE_FIELDS_EXTENSION]: value }) };
  return { openapi: '3.1.1', info: { title: 'Почта', version: '1' }, paths: {
    '/main': { $ref: '#/components/pathItems/Messages' }, '/another': { $ref: '#/components/pathItems/Messages' },
    '/alias': { $ref: '#/paths/~1main' }, '/third': { $ref: '#/paths/~1alias' },
  }, components: {
    pathItems: { Messages: { parameters: [{ in: 'query', name: 'room' }, { in: 'header', name: 'x-region', required: true }],
      post: operation, get: { parameters: [{ $ref: '#/components/parameters/Text' }] } } },
    parameters: { Text: { in: 'query', name: 'text', required: true, [VISIBLE_FIELDS_EXTENSION]: 'удалить' } },
  } };
}

/** Проверяет значения, получаемые клиентом для каждой операции. */
function shown(document: Record<string, unknown>, path: string, method = 'POST') {
  return resolveOperationTemplate(document, path, method)!.parameters.filter(f => f.showInitially).map(f => f.name);
}

test('загрузка расширения сохраняет только имена объявленных optional-полей, заголовок наследуется без учёта регистра', () => {
  const list = [{ in: 'header', name: 'x-region' }, { in: 'query', name: 'room' }];
  const first = parseOpenApi(JSON.stringify(example(list)));
  assert.deepEqual(shown(first.document, '/main'), ['room', 'X-Region']);
  assert.deepEqual(shown(first.document, '/main', 'GET'), []);
  const wire = JSON.stringify(first.document);
  assert.ok(!wire.includes('удалить'));
  assert.ok(wire.includes('"name":"X-Region"'));
  assert.deepEqual(parseOpenApi(wire), first);
});

test('изменение конкретного пути отделяет общий Path Item и ссылки на выбранный маршрут, не трогая остальные', () => {
  const original = parseOpenApi(JSON.stringify(example([{ in: 'header', name: 'x-region' }]))).document;
  const updated = updateOperationVisibleFields(original, '/main', 'post', [{ in: 'query', name: 'room' }])!;
  const reopened = parseOpenApi(JSON.stringify(updated)).document;
  for (const doc of [updated, reopened]) {
    assert.deepEqual(shown(doc, '/main'), ['room']);
    for (const alias of ['/another', '/alias', '/third']) assert.deepEqual(shown(doc, alias), ['X-Region']);
    assert.deepEqual(shown(doc, '/main', 'GET'), []);
  }
  assert.deepEqual(shown(original, '/main'), ['X-Region']);
  const cleared = updateOperationVisibleFields(reopened, '/alias', 'POST', [])!;
  assert.deepEqual(shown(cleared, '/alias'), []);
  assert.deepEqual(shown(cleared, '/third'), ['X-Region']);
  assert.equal(updateOperationVisibleFields(original, '/main', 'DELETE', []), null);
});

test('импорт и изменение отвергают лишние свойства, значения, дубли, неизвестные и неудобные для редактора поля', () => {
  const invalid = [
    null, 'room', [{ in: 'cookie', name: 'room' }], [{ in: 'header', name: 'unknown' }], [{ in: 'query', name: 'text' }],
    [{ in: 'query', name: 'room', value: 'СЕКРЕТ' }], [{ in: 'query', name: 'room', extra: true }],
    [{ in: 'query', name: 'ROOM' }], [{ in: 'query', name: 'room?value=СЕКРЕТ' }], [{ in: 'header', name: 'custom:val' }],
    [{ in: 'header', name: 'X-Region' }, { in: 'header', name: 'x-region' }],
    Array(MAX_VISIBLE_FIELDS + 1).fill({ in: 'query', name: 'room' }),
  ];
  const doc = parseOpenApi(JSON.stringify(example())).document;
  for (const list of invalid) {
    const rejects = (err: unknown) => err instanceof CollectionImportError && err.status === 422 &&
      err.code === 'INVALID_VISIBLE_FIELDS' && !JSON.stringify(err).includes('СЕКРЕТ');
    assert.throws(() => parseOpenApi(JSON.stringify(example(list))), rejects);
    assert.throws(() => updateOperationVisibleFields(doc, '/main', 'POST', list), rejects);
  }
});

test('видимость ключа авторизации переносит только исходное имя, затрагивая ровно выбранную операцию', () => {
  const input = { openapi: '3.0.4', info: { title: 'API', version: '1' }, paths: { '/a': { post: {
    parameters: [{ in: 'header', name: 'Authorization', schema: { type: 'string' } },
      { in: 'query', name: 'filter [x]=?a&b#c', schema: { type: 'number' } }],
  } }, '/b': { $ref: '#/paths/~1a' } } };
  const doc = parseOpenApi(JSON.stringify(input)).document;
  const selected = updateOperationVisibleFields(doc, '/a', 'POST', [{ in: 'header', name: 'authorization' }])!;
  assert.deepEqual(shown(selected, '/a'), ['Authorization']);
  assert.deepEqual(shown(selected, '/b'), []);
  const p = resolveOperationTemplate(selected, '/a', 'POST')!.parameters[0];
  assert.deepEqual(p, { in: 'header', name: 'Authorization', type: 'string', required: false, sensitive: true, showInitially: true });
  const encoded = updateOperationVisibleFields(doc, '/a', 'POST', [{ in: 'query', name: 'filter [x]=?a&b#c' }])!;
  assert.deepEqual(shown(encoded, '/a'), ['filter [x]=?a&b#c']);
});

test('граница начальных полей включительна, результат изменения остаётся переносимым по размеру', () => {
  const parameters = Array.from({ length: MAX_VISIBLE_FIELDS }, (_, i) => ({ in: 'query', name: 'q' + i }));
  const spec = { openapi: '3.1.1', info: { title: 'A', version: '1', description: '' },
    paths: { '/a': { get: { parameters } } } };
  const small = parseOpenApi(JSON.stringify(spec)).document;
  const result = updateOperationVisibleFields(small, '/a', 'GET', parameters)!;
  assert.equal(shown(parseOpenApi(JSON.stringify(result)).document, '/a', 'GET').length, MAX_VISIBLE_FIELDS);
  spec.info.description = 'a'.repeat(MAX_SPEC_BYTES - Buffer.byteLength(JSON.stringify(spec)));
  const full = parseOpenApi(JSON.stringify(spec)).document;
  assert.throws(() => updateOperationVisibleFields(full, '/a', 'GET', [parameters[0]]),
    (error: unknown) => error instanceof CollectionImportError && error.status === 413);
  assert.deepEqual(shown(full, '/a', 'GET'), []);
});
