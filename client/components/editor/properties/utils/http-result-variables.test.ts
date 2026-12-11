/** @fileoverview Проверка доступных переменных HTTP-ноды и их описаний в селекторе проекта. */
import { expect, it } from 'vitest';
import { nodeSchema } from '@shared/schema/tables/node-schema';
import { extractVariables } from './variables-utils';

/** Собираем переменные через тот же метод, который вызывает селектор в редакторе. */
it.each([false, true])('сохраняет значения URL в источниках переменных ручной или коллекционной ноды %s', collection => {
  const operation = { collectionTitle: 'Склад', method: 'GET', path: '/items', queryParameterHints: [{ name: 'ticket', sensitive: true }] };
  const url = '/items?lang=ru&key=secret-one&access=secret-two' + (collection ? '&ticket=secret-three' : '');
  const node = nodeSchema.parse({ id: 'api', type: 'http_request', position: { x: 0, y: 0 }, data: {
    httpRequestUrl: url, httpRequestAuthQueryName: 'access', httpRequestMethod: 'GET',
    httpRequestResponseFormat: 'file', httpRequestResponseVariable: 'download', httpRequestStatusVariable: 'code',
    ...(collection && { httpCollectionOperation: operation }),
  } });
  const { textVariables, mediaVariables } = extractVariables([node]);
  expect(mediaVariables.find(field => field.name === 'download')).toMatchObject({
    nodeId: 'api', mediaType: 'file', description: `Ответ HTTP запроса (GET ${url})`,
  });
  expect(textVariables.find(field => field.name === 'code')).toMatchObject({ nodeId: 'api', description: `Статус-код HTTP запроса (GET ${url})` });
  expect(node.data.httpRequestUrl).toBe(url);
});

/** Собирает доступные следующей ноде имена после загрузки сериализованных данных проекта. */
function pathVariables(data: Record<string, unknown>, type = 'http_request') {
  const node = nodeSchema.parse({ id: 'api', type, position: { x: 0, y: 0 }, data });
  return extractVariables([node]).textVariables.filter(variable => variable.nodeId === node.id);
}

/** Проверяет доступность трёх независимых результатов ноды и содержимое подсказки для токена. */
it('добавляет имя переменной токена пути рядом с ответом и статусом', () => {
  const data = {
    httpRequestUrl: 'https://telegram.test/bot001:DEMO/sendMessage?lang=ru',
    httpRequestPathTemplate: '/bot{token}/sendMessage', httpRequestPathValues: [{ name: 'token', value: '001:DEMO' }],
    httpRequestPathTokenVariable: 'saved_bot_token', httpRequestResponseVariable: 'payload', httpRequestStatusVariable: 'code',
  };
  const variables = pathVariables(data);
  expect(variables.map(field => field.name)).toEqual(expect.arrayContaining(['payload', 'code', 'saved_bot_token']));
  const token = variables.filter(field => field.name === 'saved_bot_token');
  expect(token).toHaveLength(1);
  expect(token[0]).toMatchObject({ nodeType: 'http_request', description: 'Токен из пути HTTP-запроса' });
  expect(JSON.stringify(token)).not.toMatch(/001:DEMO|telegram\.test|sendMessage/);
});

/** Устаревший шаблон, совпадение вне пути и запись настройки в другой ноде не создают переменных. */
it('исключает отключённую или устаревшую привязку и совпадения в заголовках и query', () => {
  const data = { httpRequestPathTokenVariable: 'saved_bot_token', httpRequestPathTemplate: '/bot{token}/sendMessage',
    httpRequestPathValues: [{ name: 'token', value: 'old' }], httpRequestUrl: 'https://stock.test/items?token={token}' };
  for (const fields of [data, { httpRequestUrl: 'https://{token}.test/items#{token}', httpRequestPathTokenVariable: 'saved_bot_token' },
    { ...data, httpRequestPathTemplate: '/orders/{id}', httpRequestUrl: '/orders/{id}' },
    { ...data, httpRequestPathTokenVariable: '', httpRequestUrl: 'https://telegram.test/botold/sendMessage' }]) {
    expect(pathVariables(fields)).toEqual([]);
  }
  expect(pathVariables({ ...data, httpRequestUrl: 'https://telegram.test/botold/sendMessage' }, 'message').map(field => field.name))
    .not.toContain('saved_bot_token');
});

/** До первого ввода значения актуальный источник определяется по самому пути, как при исполнении ноды. */
it('показывает назначение для token непосредственно в шаблоне URL', () => {
  const variables = pathVariables({ httpRequestPathTokenVariable: 'ключ_бота', httpRequestUrl: '/bot{token}/getMe' });
  expect(variables.map(field => field.name)).toEqual(['ключ_бота']);
});
