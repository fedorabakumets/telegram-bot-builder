/** @fileoverview Проверка типов и публичных перечислений для редактирования query и заголовков. */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { parseOpenApi } from './parser';
import { resolveOperationTemplate } from './operation-template';
import { MAX_ENUM_OPTIONS } from './types';

/** Собирает стандартный документ с локальными схемами и переданными параметрами. */
function example(parameters: object[], components: object = {}, openapi = '3.1.1') {
  return { openapi, info: { title: 'Каталог', version: '1' }, paths: { '/items': { get: { parameters } } }, components };
}

/** Возвращает список полей после обычного импорта или непосредственно из ранее сохранённой схемы. */
function fields(document: Record<string, unknown>, raw = false) {
  const source = raw ? document : parseOpenApi(JSON.stringify(document)).document;
  return resolveOperationTemplate(source, '/items', 'GET')!.parameters;
}

test('Типы строк, чисел, значений true/false и null сохраняются без выбора умолчания', () => {
  const refs = { schemas: { Mode: { type: 'string', enum: ['compact', 'extended'] } } };
  const data = example([
    { in: 'query', name: 'mode', schema: { $ref: '#/components/schemas/Mode' } },
    { in: 'header', name: 'X-Flag', schema: { type: 'boolean', enum: [false, true], default: true } },
    { in: 'query', name: 'price', schema: { type: ['number', 'null'], enum: [0, 1.5, null] } },
    { in: 'query', name: 'literal', schema: { type: 'string', enum: ['false', 'true', '001'] } },
    { in: 'query', name: 'pinned', schema: { const: 'read-only' } },
    { in: 'path', name: 'pathMode', schema: { type: 'string', enum: ['a', 'b'] } },
  ], refs);
  assert.deepEqual(fields(data).map(p => [p.type, p.enumValues]), [
    ['string', ['compact', 'extended']], ['boolean', [false, true]], ['number | null', [0, 1.5, null]],
    ['string', ['false', 'true', '001']], ['unknown', ['read-only']], ['string', undefined],
  ]);
  assert.ok(!JSON.stringify(fields(data)).includes('"default"'));
});

test('Сложные союзы и отсутствующие типы остаются доступны для свободного ввода, явный JSON сохраняется', () => {
  const data = example([
    { in: 'query', name: 'blank' }, { in: 'query', name: 'many', schema: { type: ['integer', 'string'] } },
    { in: 'header', name: 'X-Data', content: { 'application/json': { schema: {} } } },
    { in: 'header', name: 'X-Variant', schema: { oneOf: [{ type: 'boolean' }, { type: 'string' }] } },
    { in: 'query', name: 'allowed', schema: { allOf: [{ type: 'string', enum: ['one', 'two'] }, { enum: ['two', 'three'] }] } },
    { in: 'query', name: 'flag', schema: { type: ['boolean', 'null'] } },
    { in: 'query', name: 'object', schema: { type: 'object' } },
  ]);
  assert.deepEqual(fields(data).map(p => [p.type, p.enumValues]), [
    ['unknown', undefined], ['unknown', undefined], ['json', undefined], ['unknown', undefined],
    ['string', ['two']], ['boolean | null', undefined], ['object', undefined],
  ]);
  const legacy = example([{ in: 'query', name: 'flag', schema: { type: 'boolean', nullable: true } }], {}, '3.0.4');
  assert.equal(fields(legacy)[0].type, 'boolean | null');
});

test('Приватные поля и ключи в общей ссылке не попадают в перечисления или экспорт', () => {
  const secret = 'закрытое_значение';
  const shared = { $ref: '#/components/schemas/Shared' };
  const raw = example([
    { in: 'header', name: 'X-Access', schema: shared },
    { in: 'query', name: 'publicAlias', schema: shared },
    { in: 'query', name: 'email', schema: { enum: [secret] } },
    { in: 'query', name: 'password', schema: { enum: [secret] } },
    { in: 'query', name: 'opaque', schema: { allOf: [{ writeOnly: true }], enum: [secret] } },
    { in: 'header', name: 'Choice', schema: { enum: ['short', 'long'] } },
  ], { schemas: { Shared: { type: 'string', enum: [secret] } },
    securitySchemes: { Access: { type: 'apiKey', in: 'header', name: 'X-Access' } } });
  for (const original of [true, false]) {
    assert.deepEqual(fields(raw, original).map(p => p.enumValues), [undefined, undefined, undefined, undefined, undefined, ['short', 'long']]);
  }
  assert.ok(!JSON.stringify(parseOpenApi(JSON.stringify(raw)).document).includes(secret));
});

test('Небезопасные, слишком большие и неразличимые в HTTP списки не передаются частично', () => {
  const credential = 'Bearer TEST_MARKER';
  for (const list of [[credential, 'normal'], ['2', 2], ['control\nvalue'], [1, {}],
    ['a', 'a'], Array.from({ length: MAX_ENUM_OPTIONS + 1 }, (_, i) => i)]) {
    const data = example([{ name: 'mode', in: 'query', schema: { enum: list } }]);
    assert.equal(fields(data)[0].enumValues, undefined);
    assert.equal(fields(data, true)[0].enumValues, undefined);
    if (list.includes(credential)) assert.ok(!JSON.stringify(parseOpenApi(JSON.stringify(data))).includes(credential));
  }
  const safe = ['', 'a'.repeat(100), ...Array.from({ length: 250 }, (_, i) => 'region-' + i)];
  assert.deepEqual(fields(example([{ name: 'mode', in: 'query', schema: { type: 'string', format: 'region-code', enum: safe } }]))[0].enumValues, safe);
});
