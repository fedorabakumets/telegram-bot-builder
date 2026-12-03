/** @fileoverview Проверка поточного ограничения импорта и приватности журнала на локальном HTTP. */
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { request } from 'node:http';
import test from 'node:test';
import express from 'express';
import { createRequestBodyParsers } from '../middleware/request-body-parsers.ts';
import { mayLogApiResponse } from '../utils/api-log-policy.ts';
import { MAX_SPEC_BYTES } from '../../shared/api-collections/types.ts';
import { decodeCollectionBody, readCollectionBody } from './import-body.ts';

/**
 * Передаёт буфер несколькими фрагментами без объявления размера тела.
 * @param url - Временный адрес теста.
 * @param length - Число байтов для проверки границы.
 * @returns Код ответа.
 */
function sendChunks(url, length) {
  return new Promise((resolve, reject) => {
    const req = request(url, { method: 'POST', headers: { 'Content-Type': 'application/json' } }, res => {
      res.resume();
      res.once('end', () => resolve(res.statusCode));
    });
    req.once('error', reject);
    req.write(Buffer.alloc(length - 1, 0x20));
    req.end('1');
  });
}

test('Обычные маршруты получают JSON, импорт проверяет доступ до чтения байтов и ограничивает поток', async t => {
  const app = express();
  app.use(createRequestBodyParsers());
  app.post('/ordinary', (req, res) => res.json(req.body));
  app.post('/api/projects/:id/api-collections', (req, res, next) => {
    if (req.params.id === '1') { res.sendStatus(403); return; }
    next();
  }, readCollectionBody, (req, res) => {
    try { decodeCollectionBody(req.body); res.sendStatus(204); }
    catch (error) { res.status(error.status).json({ code: error.code }); }
  });
  const server = app.listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(() => new Promise(resolve => server.close(resolve)));
  const origin = 'http://127.0.0.1:' + server.address().port;
  const upload = origin + '/api/projects/2/api-collections';
  const headers = { 'Content-Type': 'application/json' };
  const standard = await fetch(origin + '/ordinary', { method: 'POST', headers, body: '{"a":1}' });
  assert.deepEqual(await standard.json(), { a: 1 });
  assert.equal((await fetch(origin + '/api/projects/1/api-collections', { method: 'POST', headers, body: '[' })).status, 403);
  assert.equal(await sendChunks(upload, MAX_SPEC_BYTES), 204);
  assert.equal(await sendChunks(upload, MAX_SPEC_BYTES + 1), 413);
  assert.equal((await fetch(upload, { method: 'POST', body: 'text' })).status, 415);
  assert.equal((await fetch(upload, { method: 'POST', headers, body: Buffer.from([255]) })).status, 400);
  for (const suffix of ['', '/export', '/a111aaaa-1111-1111-1111-aaaa1111aaa1']) {
    assert.equal(mayLogApiResponse('/API/projects/2/api-collections' + suffix), false);
  }
});
