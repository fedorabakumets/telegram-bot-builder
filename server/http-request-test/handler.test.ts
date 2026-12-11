/** @fileoverview Сквозная проверка API предпросмотра с подменённым исходящим транспортом. */
import assert from 'node:assert/strict';
import { once } from 'node:events';
import test from 'node:test';
import express from 'express';
import { mayLogApiResponse } from '../utils/api-log-policy';
import { createHttpRequestTestHandler } from './handler';
import { httpTestBindings } from './request-bindings';
import { httpTestUrl } from './request-url';
import type { HttpTestTransportRequest } from './transport';

/** Проверяет регистрацию синтетического токена для маскировки при обоих разделителях URL. */
test('распознаёт буквальный токен с обычным и кодированным разделителем', () => {
  for (const separator of [':', '%3A', '%3a']) {
    const secrets = new Set<string>();
    const data = { httpRequestUrl: 'https://api.telegram.org/bot123' + separator + 'test_fixture/getMe' };
    httpTestUrl(data, httpTestBindings({}, secrets), undefined, secrets);
    assert.deepEqual([...secrets], ['123:test_fixture']);
  }
});

test('проверяет один запрос, сохраняет статус сервиса и скрывает учётные данные', async t => {
  const outbound: HttpTestTransportRequest[] = [];
  const app = express();
  app.use(express.json({ limit: '64kb' }));
  app.post('/api/projects/:id/http-request-test', createHttpRequestTestHandler(
    async id => id === 4 ? { projectId: 7, token: '432100000:secret-preview-token' }
      : { projectId: 9, token: '999999999:other-project-token' },
    async request => {
      outbound.push(request);
      return {
        status: 401, contentType: 'application/json', truncated: false,
        body: JSON.stringify({ result: { first_name: 'Тест', api_key: 'секрет', echo: '432100000:secret-preview-token 432100000%3Asecret-preview-token 432100000:secret-preview-token' } }),
      };
    },
  ));
  const server = app.listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(() => new Promise<void>(resolve => { server.close(() => resolve()); }));
  const bound = server.address();
  assert(bound && typeof bound !== 'string');
  const path = '/api/projects/7/http-request-test';
  const body = {
    nodeId: 'draft', tokenId: 4,
    data: { httpRequestUrl: 'https://api.telegram.org/bot{bot_token}/getMe', httpRequestMethod: 'POST', autoTransitionTo: 'next' },
  };
  /** @param payload - Поля проверки, отправляемые в локальный маршрут. */
  const post = (payload: unknown) => fetch('http://127.0.0.1:' + bound.port + path, {
    method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(payload),
  });
  assert.equal(mayLogApiResponse(path), false);
  const foreign = await post({ ...body, tokenId: 5 });
  assert.equal(foreign.status, 404);
  assert.equal(outbound.length, 0);
  const batch = await post({ ...body, data: { ...body.data, httpRequestBatchEnabled: true } });
  assert.equal(batch.status, 400);
  assert.equal(outbound.length, 0);
  const response = await post(body);
  assert.equal(response.status, 200);
  assert.equal(response.headers.get('cache-control'), 'no-store');
  const result = await response.json();
  assert.equal(result.status, 401);
  assert.equal(result.format, 'json');
  assert.deepEqual(result.body, { result: { first_name: 'Тест', api_key: '[скрыто]', echo: '[скрыто] [скрыто] [скрыто]' } });
  assert.equal(outbound.length, 1);
  assert.equal(outbound[0].method, 'POST');
  assert.equal(outbound[0].url, 'https://api.telegram.org/bot432100000:secret-preview-token/getMe');
  assert.equal(Object.prototype.hasOwnProperty.call(outbound[0], 'autoTransitionTo'), false);

  /** Стандартный путь из коллекции Telegram получает тот же токен подключения. */
  const collectionData = { ...body.data, httpRequestUrl: 'https://api.telegram.org/bot{token}/getMyCommands' };
  const missing = await post({ nodeId: body.nodeId, data: collectionData });
  assert.equal((await missing.json()).code, 'BOT_TOKEN_REQUIRED');
  assert.equal(outbound.length, 1);
  const collection = await post({ ...body, data: collectionData });
  assert.equal(collection.status, 200);
  assert.equal(outbound[1]?.url, 'https://api.telegram.org/bot432100000:secret-preview-token/getMyCommands');
});
