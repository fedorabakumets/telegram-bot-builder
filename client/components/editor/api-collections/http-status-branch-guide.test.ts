/** @fileoverview Проверяет источник и описание веток HTTP-условия по сохранённому графу и справке операции. */
import { describe, expect, it } from 'vitest';
import type { OperationTemplate } from '@shared/api-collections/types';
import { nodeSchema, type Node } from '@shared/schema/tables/node-schema';
import type { ConditionBranch } from '@shared/types/condition-node';
import { findHttpStatusGuideSource, httpBranchResponseHint } from './http-status-branch-guide';

const operation = {
  collectionId: '4ee88c95-2359-4afa-9b06-e54bec30aa73',
  collectionTitle: 'Склад', method: 'GET' as const, path: '/items/{id}',
};
const condition = nodeSchema.parse({
  id: 'check_status', type: 'condition', position: { x: 100, y: 0 }, data: { variable: 'item_status' },
});
const guide: OperationTemplate = {
  method: 'GET', path: operation.path, parameters: [], servers: [],
  responseStatuses: ['200', '401', '4XX'],
  responseDescriptions: { '200': 'Товар найден', '401': 'Требуется авторизация', '4XX': 'Ошибка запроса', default: 'Иной ответ' },
};

/**
 * Собирает источник с сохранённой связью HTTP-запроса и переменной условия.
 * @param id - Идентификатор узла на холсте.
 * @param patch - Переопределения запроса или связи.
 * @returns Узел после чтения штатной схемой.
 */
function request(id: string, patch: Partial<Node['data']> = {}) {
  return nodeSchema.parse({ id, type: 'http_request', position: { x: 0, y: 0 }, data: {
    httpCollectionOperation: operation, enableAutoTransition: true, autoTransitionTo: condition.id,
    httpRequestStatusVariable: condition.data.variable, ...patch,
  } });
}

/**
 * Создаёт редактированную вручную ветку с произвольным идентификатором.
 * @param operator - Оператор условия.
 * @param value - Сравниваемое значение.
 * @returns Ветка без привязки к идентификаторам, выдаваемым конструктором.
 */
function branch(operator: ConditionBranch['operator'], value = ''): ConditionBranch {
  return { id: 'ручная-ветка', label: 'Моя ветка', operator, value };
}

describe('источник описаний для HTTP-условия', () => {
  /** Ручное условие на успешном выходе и созданное для ошибки пользуются одной документацией. */
  it('находит исходную операцию у обоих действующих выходов и исключает отключённую ветку ошибки', () => {
    const success = { ...condition, id: 'success' };
    const separate = request('request', { httpRequestRoutingMode: 'success_error', autoTransitionTo: success.id, httpRequestErrorTarget: condition.id });
    const nodes = [condition, success, separate];
    expect(findHttpStatusGuideSource(condition, nodes)).toEqual(operation);
    expect(findHttpStatusGuideSource(success, nodes)).toEqual(operation);
    const common = request('request', { httpRequestRoutingMode: 'after_request', autoTransitionTo: success.id, httpRequestErrorTarget: condition.id });
    expect(findHttpStatusGuideSource(condition, [common, condition])).toBeUndefined();
    expect(findHttpStatusGuideSource(success, [common, success])).toEqual(operation);
  });

  it('не выбирает произвольную документацию для общего условия ошибок двух разных операций', () => {
    const data = { httpRequestRoutingMode: 'success_error' as const, autoTransitionTo: 'success', httpRequestErrorTarget: condition.id };
    const first = request('first', data), second = request('second', { ...data, httpCollectionOperation: { ...operation, path: '/orders' } });
    expect(findHttpStatusGuideSource(condition, [condition, first, second])).toBeUndefined();
  });

  it('переиспользует одну операцию у двух входящих запросов с общей переменной статуса', () => {
    const first = request('first'), second = request('second');
    expect(findHttpStatusGuideSource(condition, [condition, first])).toEqual(first.data.httpCollectionOperation);
    expect(findHttpStatusGuideSource(condition, [second, condition, first])).toEqual(first.data.httpCollectionOperation);
  });

  it('при повторном использовании условия берёт описание только для текущей переменной', () => {
    const stock = request('stock'), orders = request('orders', {
      httpRequestStatusVariable: 'order_status', httpCollectionOperation: { ...operation, path: '/orders' },
    });
    const sources = [stock, orders];
    expect(findHttpStatusGuideSource(condition, sources)).toEqual(stock.data.httpCollectionOperation);
    const updated = { ...condition, data: { ...condition.data, variable: 'order_status' } };
    expect(findHttpStatusGuideSource(updated, sources)).toEqual(orders.data.httpCollectionOperation);
  });

  it.each([
    ['связь удалена', { autoTransitionTo: '' }], ['цель изменена', { autoTransitionTo: 'другое_условие' }],
    ['у запроса другая переменная', { httpRequestStatusVariable: 'order_status' }],
    ['статус не сохраняется', { httpRequestStatusVariable: '' }], ['операция отвязана', { httpCollectionOperation: undefined }],
  ] as const)('скрывает описание, если %s', (_name, patch) => {
    expect(findHttpStatusGuideSource(condition, [request('first', patch), condition])).toBeUndefined();
  });

  it.each([
    ['ручной запрос', undefined], ['другой путь', { ...operation, path: '/orders' }],
    ['другой метод', { ...operation, method: 'PATCH' as const }],
    ['другая коллекция', { ...operation, collectionId: 'a0e26688-ac10-47ce-91e6-9a9a1686ba21' }],
  ] as const)('скрывает неоднозначную подсказку, если также подключён %s', (_name, other) => {
    const first = request('first'), second = request('second', { httpCollectionOperation: other });
    expect(findHttpStatusGuideSource(condition, [first, second, condition])).toBeUndefined();
    expect(findHttpStatusGuideSource(condition, [second, first, condition])).toBeUndefined();
  });
});

describe('описание ветки HTTP-условия', () => {
  it('отдаёт точный код, класс или описание по умолчанию для соответствующего оператора', () => {
    expect(httpBranchResponseHint(branch('equals', '401'), guide)).toEqual({ code: '401', description: 'Требуется авторизация' });
    expect(httpBranchResponseHint(branch('starts_with', '4'), guide)).toEqual({ code: '4XX', description: 'Ошибка запроса' });
    expect(httpBranchResponseHint(branch('else'), guide)).toEqual({ code: 'Иначе', description: 'Иной ответ' });
  });

  it('берёт описание класса лишь для необъявленного точного кода, оставляя видимым сам код', () => {
    expect(httpBranchResponseHint(branch('equals', '404'), guide)).toEqual({ code: '404', description: 'Ошибка запроса' });
    const declared = { ...guide, responseStatuses: [...guide.responseStatuses!, '404'] };
    expect(httpBranchResponseHint(branch('equals', '404'), declared)).toBeUndefined();
    expect(httpBranchResponseHint(branch('equals', '404'), {
      ...declared, responseDescriptions: { ...guide.responseDescriptions, '404': '  ' },
    })).toBeUndefined();
  });

  it('оставляет обычную подпись у неподходящего оператора и при отсутствии пояснения', () => {
    expect(httpBranchResponseHint(branch('not_equals', '401'), guide)).toBeUndefined();
    expect(httpBranchResponseHint(branch('equals', '503'), guide)).toBeUndefined();
    expect(httpBranchResponseHint(branch('starts_with', '40'), guide)).toBeUndefined();
    expect(httpBranchResponseHint(branch('else'), { ...guide, responseDescriptions: {} })).toBeUndefined();
    expect(httpBranchResponseHint(branch('equals', '200'), { ...guide, responseDescriptions: undefined })).toBeUndefined();
    expect(httpBranchResponseHint(branch('equals', '200'), undefined)).toBeUndefined();
  });
});
