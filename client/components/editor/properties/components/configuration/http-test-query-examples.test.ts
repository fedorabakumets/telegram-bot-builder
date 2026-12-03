/** @fileoverview Проверка заполнения пустых query-полей в копии тестового запроса. */
import { expect, it } from 'vitest';
import type { Node } from '@shared/schema';
import type { OperationTemplate } from '@shared/api-collections/types';
import { applyHttpTestQueryExamples, httpTestQueryExamples } from './http-test-query-examples';
import { projectHttpRequestUrl } from './http-request-url-query';

it('берёт примеры для пустых включённых полей из URL и таблицы, сохраняя поля сценария', () => {
  const data = {
    httpRequestUrl: 'https://api.telegram.org/bot{token}/setMyName?name=ба&literal=готово',
    httpRequestQueryParams: JSON.stringify([{ key: 'language_code', value: '' }, { key: 'disabled', value: '' }]),
    httpRequestOmittedParameters: [{ in: 'query', name: 'disabled' }],
  } as Node['data'];
  const guide: OperationTemplate = {
    method: 'POST', path: '/setMyName', servers: [],
    parameters: ['name', 'language_code', 'disabled', 'absent'].map(name =>
      ({ name, in: 'query', required: false, type: 'string', example: name === 'language_code' ? 'ru' : 'Мой бот' })),
  };
  const examples = httpTestQueryExamples(data, guide);
  expect(examples).toEqual([{ name: 'name', value: 'Мой бот' }, { name: 'language_code', value: 'ru' }]);
  const copy = applyHttpTestQueryExamples(data, new Map(examples.map(({ name, value }) => [name, value])));
  expect(projectHttpRequestUrl(copy.httpRequestUrl!, copy.httpRequestQueryParams!).rows).toEqual([
    { key: 'name', value: 'Мой бот' }, { key: 'literal', value: 'готово' },
    { key: 'language_code', value: 'ru' }, { key: 'disabled', value: '' },
  ]);
  expect(data.httpRequestUrl).toContain('?name=ба&');
});
