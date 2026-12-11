/** @fileoverview Предпросмотр настроенных полей запроса, живая правка и совместимость со старым проектом. */
import { expect, it } from 'vitest';
import { getOperationPreviewParameters } from './operation-card-value';
import { buildCollectionComponent } from './operation-template';
import type { CollectionMeta, OperationParameter } from '@shared/api-collections/types';

const collection: CollectionMeta = { id: 'api', title: 'Телеграм', apiVersion: '1', openapiVersion: '3.1.0', operationCount: 1, createdAt: '' };
const source = { collectionTitle: 'Телеграм', method: 'POST' as const, path: '/sendMessage' };
/** Возвращает текущее содержимое редактора пар в формате стандартной HTTP-ноды. */
function query(...pairs: Array<[string, unknown]>) {
  return JSON.stringify(pairs.map(([key, value]) => ({ key, value })));
}

it('показывает все именованные пары после ввода и изменения, включая пустую строку, ноль, флаг и переменную', () => {
  const data = { httpCollectionOperation: { ...source, optionalParameters: [{ name: 'unused', in: 'query' as const }] },
    httpRequestQueryParams: query(['text', 'привет'], ['chat_id', '{chat_id}'], ['parse_mode', ''], ['silent', false], ['offset', 0], ['', '']) };
  expect(getOperationPreviewParameters(data)).toEqual([
    { label: 'text', value: 'привет' }, { label: 'chat_id', value: '{chat_id}' }, { label: 'parse_mode', value: 'не задано' },
    { label: 'silent', value: 'false' }, { label: 'offset', value: '0' },
  ]);
  expect(getOperationPreviewParameters({ ...data, httpRequestQueryParams: query(['text', 'пока']) }))
    .toEqual([{ label: 'text', value: 'пока' }]);
  expect(getOperationPreviewParameters({ ...data, httpRequestPreviewParameter: '' })).toEqual(getOperationPreviewParameters(data));
});

it('берёт последнее значение повтора и поднимает прежний выбранный параметр, сохраняя остальные', () => {
  const data = { httpCollectionOperation: { ...source, cardParameters: [{ name: 'rpm', title: 'Обороты', type: 'number' as const }] },
    httpRequestQueryParams: query(['rpm', 1], ['ConnectorID', 2], ['rpm', 3]), httpRequestPreviewParameter: 'ConnectorID' };
  expect(getOperationPreviewParameters(data)).toEqual([{ label: 'Коннектор', value: '2' }, { label: 'Обороты', value: '3' }]);
  expect(getOperationPreviewParameters({ ...data, httpRequestQueryParams: '{"text":"legacy"}' })).toEqual([{ label: 'text', value: 'legacy' }]);
  expect(getOperationPreviewParameters({ ...data, httpRequestQueryParams: 'неверный json' })).toEqual([]);
});

/** У отключённых полей сохраняются имена и подписи; значения в список не переносятся. */
it('показывает отключённые query-поля один раз после передаваемых и учитывает режим показа', () => {
  const off = (name: string) => ({ in: 'query' as const, name });
  const data = {
    httpCollectionOperation: { ...source, queryParameterHints: [{ name: 'ticket', title: 'Ключ доступа', sensitive: true }] },
    httpRequestQueryParams: query(['text', 'отправить'], ['flag', '']),
    httpRequestOmittedParameters: [off('text'), off('ticket'), { in: 'header' as const, name: 'Authorization' },
      off('flag'), off('ticket'), off('TEXT')],
  };
  const ticket = { label: 'Ключ доступа', value: 'Не передаётся', omitted: true };
  const rows = [{ label: 'text', value: 'отправить' }, { label: 'flag', value: 'не задано' }];
  const upper = { label: 'TEXT', value: 'Не передаётся', omitted: true };
  expect(getOperationPreviewParameters(data)).toEqual([...rows, ticket, upper]);
  expect(getOperationPreviewParameters({ ...data, httpRequestPreviewParameter: 'TEXT' })).toEqual([upper, ...rows, ticket]);
  expect(getOperationPreviewParameters({ ...data, httpRequestPreviewParameter: '' })).toEqual(getOperationPreviewParameters(data));
  expect(getOperationPreviewParameters({ ...data, httpCollectionOperation: undefined })).toEqual([]);
});

/** В позициях учитываются и дублирующиеся пары, хотя на карточке каждое имя показано только один раз. */
it('показывает отключённую строку на месте исходной пары и сохраняет положение передаваемого одноимённого поля', () => {
  const data = {
    httpCollectionOperation: source,
    httpRequestQueryParams: query(['a', 1], ['a', 2], ['b', 3], ['c', 4]),
    httpRequestOmittedParameters: [
      { in: 'query' as const, name: 'c', index: 0 }, { in: 'header' as const, name: 'header', index: 0 },
      { in: 'query' as const, name: 'между', index: 3 }, { in: 'query' as const, name: 'последнее' },
    ],
  };
  expect(getOperationPreviewParameters(data)).toEqual([
    { label: 'a', value: '2' }, { label: 'между', value: 'Не передаётся', omitted: true },
    { label: 'b', value: '3' }, { label: 'c', value: '4' }, { label: 'последнее', value: 'Не передаётся', omitted: true },
  ]);
});

it('показывает исходные значения query из URL и таблицы, включая ключи, переменные и вложенный JSON', () => {
  const data = { httpCollectionOperation: source, httpRequestAuthQueryName: 'access',
    httpRequestUrl: '/orders?inline_token=только-в-адресе', httpRequestHeaders: '{"Name":"только-в-заголовке"}', httpRequestBody: 'только-в-теле',
    httpRequestQueryParams: query(['text', 'привет'], ['access', 112], ['token', 'secret'], ['пароль', 'secret'],
      ['chat_id', 1234567], ['user_id', 17], ['api_key', '{credentials}'], ['reply_markup', '{"nested":{"password":"secret"}}']) };
  expect(getOperationPreviewParameters(data)).toEqual([
    { label: 'inline_token', value: 'только-в-адресе' }, { label: 'text', value: 'привет' },
    { label: 'access', value: '112' }, { label: 'token', value: 'secret' }, { label: 'пароль', value: 'secret' },
    { label: 'chat_id', value: '1234567' }, { label: 'user_id', value: '17' }, { label: 'api_key', value: '{credentials}' },
    { label: 'reply_markup', value: '{"nested":{"password":"secret"}}' },
  ]);
  expect(getOperationPreviewParameters({ ...data, httpCollectionOperation: undefined })).toEqual([]);
});

/** Пары из вставленного адреса подчиняются тем же правилам предпросмотра, что и ранее сохранённые значения. */
it('учитывает URL, дублирующиеся имена, сохранённый порядок отключённых строк и старый объектный формат', () => {
  const data = {
    httpCollectionOperation: { ...source, queryParameterHints: [{ name: 'hint', sensitive: true }] },
    httpRequestAuthQueryName: 'access',
    httpRequestUrl: '/orders/{id}?text=старое&note=A%2BB+C&hint=secret&access=secret&chat_id={chat_id}#secret',
    httpRequestQueryParams: JSON.stringify({ text: 'новое', settings: { limit: 0, token: 'secret' }, active: false }),
    httpRequestOmittedParameters: [{ in: 'query' as const, name: 'limit', index: 2 }],
    httpRequestPreviewParameter: 'chat_id',
  };
  expect(getOperationPreviewParameters(data)).toEqual([
    { label: 'chat_id', value: '{chat_id}' }, { label: 'text', value: 'новое' }, { label: 'note', value: 'A+B C' },
    { label: 'limit', value: 'Не передаётся', omitted: true }, { label: 'hint', value: 'secret' },
    { label: 'access', value: 'secret' }, { label: 'settings', value: '{"limit":0,"token":"secret"}' }, { label: 'active', value: 'false' },
  ]);
  expect(getOperationPreviewParameters({ ...data, httpRequestPreviewParameter: '' })).toEqual(
    getOperationPreviewParameters({ ...data, httpRequestPreviewParameter: undefined }));
});

/** Схема и выбор способа авторизации сохраняют отображаемое значение получателя. */
it('показывает введённый chat_id при любом способе авторизации и признаке поля в схеме', () => {
  for (const value of ['тт', '-1001234567890', '@channel', '{chat_id}']) {
    const data = { httpCollectionOperation: source, httpRequestQueryParams: query(['chat_id', value]) };
    expect(getOperationPreviewParameters(data)).toEqual([{ label: 'chat_id', value }]);
  }
  const data = { httpCollectionOperation: source, httpRequestQueryParams: query(['chat_id', 'обычное значение']) };
  const expected = [{ label: 'chat_id', value: 'обычное значение' }];
  expect(getOperationPreviewParameters({ ...data, httpRequestAuthQueryName: 'chat_id' })).toEqual(expected);
  expect(getOperationPreviewParameters({ ...data, httpCollectionOperation: {
    ...source, queryParameterHints: [{ name: 'chat_id', sensitive: true }],
  } })).toEqual(expected);
});

it('сохраняет только нужные подсказки схемы и применяет их к полям любого типа', () => {
  const parameters: OperationParameter[] = [
    { name: 'message', type: 'string', required: true, in: 'query', title: 'Сообщение' },
    { name: 'ticket', type: 'integer', required: true, in: 'query', sensitive: true },
    { name: 'ConnectorID', type: 'string', required: true, in: 'query' },
    { name: 'X-Id', type: 'number', required: true, in: 'header', title: 'Код' },
  ];
  const { defaultData } = buildCollectionComponent(collection, { ...source, parameters, servers: [] });
  expect(defaultData.httpRequestPreviewParameter).toBeUndefined();
  expect(defaultData.httpCollectionOperation.queryParameterHints).toEqual([{ name: 'message', title: 'Сообщение' }, { name: 'ticket', sensitive: true }]);
  expect(getOperationPreviewParameters({ ...defaultData, httpRequestQueryParams: query(['message', 'тест'], ['ticket', 'abc'], ['ConnectorID', '1']) }))
    .toEqual([{ label: 'Сообщение', value: 'тест' }, { label: 'ticket', value: 'abc' }, { label: 'Коннектор', value: '1' }]);
});
