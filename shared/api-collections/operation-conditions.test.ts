/** @fileoverview Проверка подсказок обязательности из OpenAPI 3.1 и описаний составных схем. */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { parseOpenApi } from './parser';
import { resolveOperationTemplate } from './operation-template';

/**
 * Пропускает схему формы по обычному пути импорта и выбора операции.
 * @param schema - Схема тела.
 * @param openapi - Версия OpenAPI.
 * @returns Поля формы, их описания и обязательность.
 */
function operation(schema: object, openapi = '3.1.0') {
  const bodyRef = '#/components/requestBodies/Shipping';
  const document = { openapi, info: { title: 'Доставка', version: '1' }, paths: { '/create/{id}': {
    parameters: [{ $ref: '#/components/parameters/Id', description: 'Код заказа' }],
    post: { parameters: [
      { name: 'priority', in: 'query', required: true, description: 'Приоритет', schema: { type: 'string' } },
      { name: 'X-Region', in: 'header', schema: { $ref: '#/components/schemas/Region' } },
    ], requestBody: { $ref: bodyRef, description: 'Данные заказа' } },
  } }, components: {
    parameters: { Id: { in: 'path', name: 'id', description: 'Идентификатор', schema: { type: 'integer' } } },
    schemas: { Region: { type: 'string', description: 'Регион' }, Mode: { type: 'string', const: 'courier' },
      Address: { type: 'object', required: ['street'], properties: { street: { type: 'string', description: 'Улица' } } } },
    requestBodies: { Shipping: { required: true, description: 'Груз', content: { 'application/json': { schema } } } },
  } };
  return resolveOperationTemplate(parseOpenApi(JSON.stringify(document)).document, '/create/{id}', 'POST')!;
}

test('Описания на Reference Object в 3.1 имеют приоритет, в 3.0 используются целевые', () => {
  for (const [version, pathDescription, bodyDescription] of [['3.0.4', 'Идентификатор', 'Груз'], ['3.1.1', 'Код заказа', 'Данные заказа']]) {
    const op = operation({ type: 'object' }, version);
    assert.deepEqual(op.parameters.map(p => [p.in, p.required, p.description]), [
      ['path', true, pathDescription], ['query', true, 'Приоритет'], ['header', false, 'Регион'],
    ]);
    assert.equal(op.requestBody?.description, bodyDescription);
    assert.equal(op.requestBody?.required, true);
  }
});

test('Условия из allOf и ссылок сохраняют ветви и описания полей, встречающихся только в ветви', () => {
  const schema = { type: 'object', properties: { mode: { type: 'string' } }, required: ['reference'],
    allOf: [{ if: { properties: { mode: { $ref: '#/components/schemas/Mode' } }, required: ['mode'] },
      then: { $ref: '#/components/schemas/Address' }, else: { required: ['pickup'] } }] };
  const guide = operation(schema).requestBody!;
  assert.deepEqual(guide.requiredRules, [{ field: 'mode', equals: 'courier', matchesWhenMissing: false, thenRequired: ['street'], elseRequired: ['pickup'] }]);
  assert.deepEqual(guide.fields.find(p => p.name === 'street'), { name: 'street', type: 'string', description: 'Улица', required: false });
  assert.deepEqual(guide.fields.find(p => p.name === 'pickup'), { name: 'pickup', type: 'json', required: false });
  assert.deepEqual(guide.fields.find(p => p.name === 'reference'), { name: 'reference', type: 'json', required: true });
  const old = operation(schema, '3.0.4').requestBody!;
  assert.equal(old.requiredRules, undefined);
  assert.deepEqual(old.fields.map(p => p.name), ['mode', 'reference']);
  const unknownDialect = operation({ ...schema, $schema: 'http://json-schema.org/draft-04/schema#' }).requestBody!;
  assert.equal(unknownDialect.requiredRules, undefined);
});

test('Дискриминатор сохраняет тип null, false и 0 и ветку при отсутствующем свойстве', () => {
  for (const value of [null, false, 0, '0']) {
    const requiredRules = operation({ type: 'object', properties: { mode: {}, code: {} },
      if: { properties: { mode: { enum: [value] } } }, then: { required: ['code'] } }).requestBody?.requiredRules;
    assert.deepEqual(requiredRules, [{ field: 'mode', equals: value, matchesWhenMissing: true, thenRequired: ['code'], elseRequired: [] }]);
  }
});

test('Дискриминатор, объявленный только в if.properties, доступен без выдуманного типа для других значений', () => {
  const guide = operation({ properties: { limit: { type: 'number' } },
    if: { properties: { mode: { const: 'batch' } }, required: ['mode'] },
    then: { required: ['limit'] } }).requestBody!;
  assert.deepEqual(guide.requiredRules, [{ field: 'mode', equals: 'batch', matchesWhenMissing: false, thenRequired: ['limit'], elseRequired: [] }]);
  assert.deepEqual(guide.fields.find(p => p.name === 'mode'), { name: 'mode', required: false, type: 'json' });
});

test('Сложные предикаты пропускаются целиком и не делают поле обязательным', () => {
  for (const condition of [
    { properties: { mode: { const: 'courier', pattern: '^[a-z]{3}$' } } },
    { properties: { mode: { $ref: '#/components/schemas/Mode', minLength: 20 } } },
    { properties: { mode: { const: 'courier' }, id: { const: 1 } } },
    { properties: { mode: { const: 'courier' } }, required: ['id'] },
    { properties: { mode: { const: 'courier', type: 'integer' } } },
    { anyOf: [{ properties: { mode: { const: 'courier' } } }, {}] },
  ]) {
    const guide = operation({ properties: { mode: {}, id: {}, street: {} }, if: condition, then: { required: ['street'] } }).requestBody!;
    assert.equal(guide.requiredRules, undefined);
    assert.ok(guide.fields.every(f => !f.required));
  }
});

test('Условия не раскрывают секретное значение дискриминатора и не учитывают поля только для чтения', () => {
  const fields = { access: { format: 'password' }, kind: { type: 'string' }, out: { readOnly: true } };
  const guide = operation({ properties: fields, allOf: [
    { if: { properties: { access: { const: 'СКРЫТО' } } }, then: { required: ['kind'] } },
    { if: { properties: { kind: { const: 'manual' } } }, then: { required: ['out'] } },
  ] }).requestBody!;
  assert.equal(guide.requiredRules, undefined);
  assert.ok(!JSON.stringify(guide).includes('СКРЫТО'));
});
