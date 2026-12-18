/** @fileoverview HTTP проверки актуальности HTML и обработки отсутствующих клиентских чанков. */
import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { mkdtemp, mkdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import type { AddressInfo } from 'node:net';
import type { Server } from 'node:http';
import express from 'express';
import { once } from 'node:events';
import { registerClientIndexFallback, createClientStatic, rejectMissingClientAsset } from './clientAssetMiddleware';

/** Временный каталог клиентской сборки. */
let fixtureRoot: string;
/** Изолированный HTTP сервер проверяемых middleware. */
let server: Server;
/** Базовый адрес изолированного HTTP сервера. */
let baseUrl: string;

before(async () => {
  fixtureRoot = await mkdtemp(path.join(tmpdir(), 'tbb-client-assets-'));
  await mkdir(path.join(fixtureRoot, 'assets'));
  await writeFile(path.join(fixtureRoot, 'index.html'), '<!-- @fileoverview Тестовая страница. --><main>Приложение</main>');
  await writeFile(path.join(fixtureRoot, 'assets', 'profile-current.js'), '/** @fileoverview Тестовый чанк. */ export default 1;');
  const app = express();
  app.use(createClientStatic(fixtureRoot));
  app.use(rejectMissingClientAsset);
  registerClientIndexFallback(app, fixtureRoot);
  server = await new Promise<Server>((resolve) => {
    const listeningServer = app.listen(0, '127.0.0.1', () => resolve(listeningServer));
  });
  baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});

after(async () => {
  server?.closeAllConnections();
  if (server) await new Promise<void>((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
  if (fixtureRoot) {
    const relativeFixture = path.relative(path.resolve(tmpdir()), path.resolve(fixtureRoot));
    assert.ok(relativeFixture.startsWith('tbb-client-assets-') && !relativeFixture.includes(path.sep));
    await rm(fixtureRoot, { recursive: true, force: true });
  }
});

/** Проверяет ограничение чтения HTML независимо от раздачи ресурсов. */
test('ограничивает повторные запросы SPA, сохраняя доступ к чанкам', async () => {
  const app = express();
  app.use(createClientStatic(fixtureRoot));
  registerClientIndexFallback(app, fixtureRoot, 1);
  const limited = app.listen(0, '127.0.0.1');
  await once(limited, 'listening');
  const origin = `http://127.0.0.1:${(limited.address() as AddressInfo).port}`;
  try {
    assert.equal((await fetch(origin + '/profile')).status, 200);
    assert.equal((await fetch(origin + '/editor')).status, 429);
    assert.equal((await fetch(origin + '/assets/profile-current.js')).status, 200);
  } finally {
    limited.closeAllConnections();
    limited.close();
  }
});

test('сохраняет JavaScript и корректный MIME существующего чанка', async () => {
  const response = await fetch(`${baseUrl}/assets/profile-current.js`);
  assert.equal(response.status, 200);
  assert.match(response.headers.get('content-type') ?? '', /javascript/);
  assert.match(await response.text(), /export default 1/);
});

test('отсутствующий чанк и каталог assets возвращают 404 без кеширования и HTML', async () => {
  for (const resource of ['/assets/profile-old.js', '/assets/profile-old.js?v=old', '/assets/']) {
    const response = await fetch(`${baseUrl}${resource}`, { redirect: 'manual' });
    assert.equal(response.status, 404);
    assert.equal(response.headers.get('cache-control'), 'no-store');
    assert.match(response.headers.get('content-type') ?? '', /text\/plain/);
    assert.doesNotMatch(await response.text(), /<main>/);
  }
});

test('прямой index, корень и SPA маршруты получают HTML с запретом кеширования', async () => {
  for (const route of ['/', '/index.html', '/profile', '/projects/69?tab=bot']) {
    const response = await fetch(`${baseUrl}${route}`);
    assert.equal(response.status, 200);
    assert.match(response.headers.get('content-type') ?? '', /text\/html/);
    assert.equal(response.headers.get('cache-control'), 'no-cache, no-store, must-revalidate');
    assert.equal(response.headers.get('pragma'), 'no-cache');
    assert.equal(response.headers.get('expires'), '0');
    assert.match(await response.text(), /Приложение/);
  }
});
