/** @fileoverview Проверяет один ручной HTTP-запрос на подставных DNS, клиентах HTTP и TLS. */
import assert from 'node:assert/strict';
import dns from 'node:dns/promises';
import { EventEmitter } from 'node:events';
import http from 'node:http';
import https from 'node:https';
import { Readable } from 'node:stream';
import { test, type TestContext } from 'node:test';
import { HTTP_TEST_BODY_LIMIT } from './transport-policy';
import { runHttpTestTransport } from './transport';

const publicA = { address: '8.8.8.8', family: 4 };
const publicAAAA = { address: '2001:4860:4860::8888', family: 6 };
const input = { url: 'https://service.test:8443/users?q=1#panel', method: 'GET' };

/**
 * Подменяет оба сетевых клиента и сохраняет фактические параметры запроса без открытия сокета.
 * @param context - Контекст теста с автоматическим восстановлением моков.
 * @param reply - Ответ, возвращаемый тестовым транспортом.
 * @returns Список исходящих запросов.
 */
function network(context: TestContext, reply = () => response()) {
  const calls: https.RequestOptions[] = [];
  const intercept = (options: https.RequestOptions, done: (res: Readable) => void) => {
    calls.push(options);
    return Object.assign(new EventEmitter(), { end: () => done(reply()) });
  };
  context.mock.method(http, 'request', intercept);
  context.mock.method(https, 'request', intercept);
  return calls;
}

/**
 * Создаёт завершённый поток с HTTP-статусом и заголовками для тестового клиента.
 * @param size - Размер данных.
 * @param status - HTTP-код.
 * @param headers - Дополнительные заголовки.
 * @returns Поток байтов с метаданными ответа.
 */
function response(size = 2, status = 200, headers: Record<string, string> = {}) {
  return Object.assign(Readable.from([Buffer.alloc(size, 'a')]), { statusCode: status,
    headers: { 'content-type': 'text/plain', ...headers } });
}

test('закрепляет один проверенный IPv6, сохраняет Host и SNI, возвращает 302 без второго запроса', async t => {
  const resolver = t.mock.method(dns, 'lookup', async () => [publicAAAA, publicA]);
  const calls = network(t, () => response(2, 302, { location: 'https://next.test/' }));
  const result = await runHttpTestTransport({ ...input, headers: { Authorization: 'Bearer demo' } });
  assert.deepEqual(result, { status: 302, body: 'aa', contentType: 'text/plain', truncated: false });
  assert.deepEqual(resolver.mock.calls[0].arguments, ['service.test', { all: true, verbatim: true }]);
  assert.equal(resolver.mock.callCount(), 1);
  assert.equal(calls.length, 1);
  const [request] = calls;
  assert.equal(request.hostname, publicAAAA.address);
  assert.equal(request.family, 6);
  assert.equal(request.servername, 'service.test');
  assert.equal(request.rejectUnauthorized, true);
  assert.equal(request.agent, false);
  assert.equal(request.path, '/users?q=1');
  assert.deepEqual({ ...request.headers }, { host: 'service.test:8443', authorization: 'Bearer demo', 'accept-encoding': 'identity' });
});

test('отклоняет внутренние, специальные и смешанные DNS-ответы до соединения', async t => {
  let records = [publicA];
  t.mock.method(dns, 'lookup', async () => records);
  const calls = network(t);
  for (const [family, addresses] of [
    [4, ['127.0.0.1', '10.0.0.1', '169.254.0.1', '198.18.0.1', '168.63.129.16']],
    [6, ['::1', 'fc00::1', 'fe80::1', '::ffff:10.0.0.1', '64:ff9b::1', '2002::1', '2001:db8::1', '3fff::1']],
  ] as const) {
    for (const address of addresses) {
      records = [publicA, { family, address }];
      await assert.rejects(runHttpTestTransport(input), { code: 'DESTINATION_BLOCKED' });
      await assert.rejects(runHttpTestTransport({ ...input, url: 'http://' + (family === 6 ? '[' + address + ']' : address) }), { code: 'DESTINATION_BLOCKED' });
    }
  }
  records = [];
  await assert.rejects(runHttpTestTransport(input), { code: 'DESTINATION_BLOCKED' });
  assert.equal(calls.length, 0);
});

test('отклоняет схему, реквизиты в URL, служебные заголовки и превышения до DNS', async t => {
  const resolver = t.mock.method(dns, 'lookup', async () => [publicA]);
  const calls = network(t);
  for (const url of ['file:///tmp/file', 'https://user:demo@service.test', 'https://service.test/' + 'a'.repeat(8192)]) {
    await assert.rejects(runHttpTestTransport({ ...input, url }), { code: 'DESTINATION_BLOCKED' });
  }
  for (const key of ['HOST', 'Proxy-Authorization', 'Transfer-Encoding', 'Content-Length', 'Upgrade', 'Connection']) {
    await assert.rejects(runHttpTestTransport({ ...input, headers: { [key]: 'demo' } }), { code: 'INVALID_REQUEST' });
  }
  for (const patch of [{ method: 'CONNECT' }, { headers: { 'X-Test': 'a\r\nb' } },
    { headers: { 'X-Test': 'a'.repeat(16384) } }, { body: 'a'.repeat(HTTP_TEST_BODY_LIMIT + 1) }]) {
    await assert.rejects(runHttpTestTransport({ ...input, ...patch }), { code: 'INVALID_REQUEST' });
  }
  assert.equal(resolver.mock.callCount(), 0);
  assert.equal(calls.length, 0);
});

test('считает байты потока, игнорирует размер представления HEAD и не выдаёт частичное тело', async t => {
  t.mock.method(dns, 'lookup', async () => [publicA]);
  let stream = response(HTTP_TEST_BODY_LIMIT);
  network(t, () => stream);
  assert.equal((await runHttpTestTransport(input)).body.length, HTTP_TEST_BODY_LIMIT);
  stream = response(HTTP_TEST_BODY_LIMIT + 1);
  assert.deepEqual(await runHttpTestTransport(input), { status: 200, contentType: 'text/plain', body: '', truncated: true });
  assert.equal(stream.destroyed, true);
  stream = response(0, 200, { 'content-length': String(HTTP_TEST_BODY_LIMIT + 1) });
  assert.equal((await runHttpTestTransport(input)).truncated, true);
  stream = response(0, 200, { 'content-length': String(HTTP_TEST_BODY_LIMIT + 1) });
  assert.deepEqual(await runHttpTestTransport({ ...input, method: 'HEAD' }), { status: 200, contentType: 'text/plain', body: '', truncated: false });
});

test('общий дедлайн и отмена охватывают DNS и не допускают позднего соединения', async t => {
  let releaseDns!: (addresses: (typeof publicA)[]) => void;
  const pending = new Promise<(typeof publicA)[]>(resolve => { releaseDns = resolve; });
  const resolver = t.mock.method(dns, 'lookup', () => pending);
  const calls = network(t);
  await assert.rejects(runHttpTestTransport({ ...input, timeoutMs: 10 }), { code: 'TIMEOUT' });
  const cancel = new AbortController();
  const second = runHttpTestTransport(input, cancel.signal);
  cancel.abort();
  await assert.rejects(second, { code: 'ABORTED' });
  releaseDns([publicA]);
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(resolver.mock.callCount(), 2);
  assert.equal(calls.length, 0);
});

test('ошибка DNS содержит только публичный код и пояснение без исходных данных', async t => {
  t.mock.method(dns, 'lookup', async () => { throw new Error('закрытый служебный контекст'); });
  network(t);
  await assert.rejects(runHttpTestTransport(input), { code: 'NETWORK_ERROR', message: 'Не удалось получить ответ от сервера.' });
});
