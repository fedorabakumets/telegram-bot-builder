/** @fileoverview Проверка описаний кодов, диапазонов и default для конкретной операции OpenAPI. */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { parseOpenApi } from './parser';
import { resolveOperationTemplate } from './operation-template';
import { MAX_RESPONSE_DESCRIPTION_CHARS } from './types';

/**
 * Готовит две операции с разными ответами и общей цепочкой внутренних ссылок.
 * @param openapi - Версия для проверки приоритета пояснения в Reference Object.
 * @returns Документ в формате импорта и уже сохранённой коллекции.
 */
function document(openapi: string) {
  const missing = { $ref: '#/components/responses/Missing' };
  return { openapi, info: { title: 'Отгрузки', version: '1' },
    components: { responses: { Missing: { description: 'Общее описание' }, Alias: { ...missing, description: 'Промежуточная ссылка' } } },
    paths: { '/stock': {
      get: { responses: { '204': {}, '404': { $ref: '#/components/responses/Alias', description: 'Ошибка этой операции' },
        '409': { $ref: '#/components/responses/Alias' }, '4XX': missing,
        '5XX': { description: '   ' }, default: { description: ' Другой\n  ответ ' },
        '099': { description: 'Некорректный код' }, 'x-extra': { description: 'Расширение' } } },
      post: { responses: { '404': { description: 'Описание другой операции' } } },
      delete: { responses: { default: { description: 'Только ответ по умолчанию' } } },
      patch: { responses: { '200': {}, default: { description: ' \n ' } } },
    } } };
}

test('Описания принадлежат конкретной операции и учитывают приоритет ближайшего $ref только в OpenAPI 3.1', () => {
  for (const version of ['3.0.3', '3.1.1']) {
    const raw = document(version);
    for (const source of [raw, parseOpenApi(JSON.stringify(raw)).document]) {
      const get = resolveOperationTemplate(source, '/stock', 'GET');
      assert.deepEqual(get?.responseDescriptions, {
        '404': version === '3.1.1' ? 'Ошибка этой операции' : 'Общее описание',
        '409': version === '3.1.1' ? 'Промежуточная ссылка' : 'Общее описание',
        '4XX': 'Общее описание', default: 'Другой ответ',
      });
      assert.deepEqual(get?.responseStatuses, ['204', '404', '409', '4XX', '5XX']);
      assert.deepEqual(get?.successResponse, { status: '204' });
      assert.deepEqual(resolveOperationTemplate(source, '/stock', 'POST')?.responseDescriptions, { '404': 'Описание другой операции' });
      const onlyDefault = resolveOperationTemplate(source, '/stock', 'DELETE');
      assert.deepEqual(onlyDefault?.responseDescriptions, { default: 'Только ответ по умолчанию' });
      assert.equal(onlyDefault?.responseStatuses, undefined);
      assert.equal('responseDescriptions' in resolveOperationTemplate(source, '/stock', 'PATCH')!, false);
    }
  }
});

test('Нечитаемая ссылка не выдаёт выдуманный текст и не скрывает допустимые описания соседей', () => {
  const source = { openapi: '3.1.0', components: { responses: { cyclic: { $ref: '#/components/responses/cyclic' } } },
    paths: { '/test': { get: { responses: { '400': { $ref: '#/components/responses/cyclic', description: 'Цикл' },
      '401': { $ref: 'https://manual.test/response.json' }, '500': { $ref: '#/missing' },
      '403': { description: '🙂'.repeat(400) }, default: { description: 42 } } } } } };
  const expected = '🙂'.repeat(MAX_RESPONSE_DESCRIPTION_CHARS - 1) + '…';
  assert.deepEqual(resolveOperationTemplate(source, '/test', 'GET')?.responseDescriptions, { '403': expected });
});
