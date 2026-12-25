/** @fileoverview Проверка HTTP-маршрута аватара с реальным кэшем и потоковой передачей. */
import { once } from 'node:events';
import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import express from 'express';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({ token: vi.fn(), fetch: vi.fn() }));
vi.mock('../../server/storages/storage', () => ({ storage: { getDefaultBotToken: mocks.token } }));
vi.mock('../../server/utils/telegram-proxy', () => ({ fetchWithProxy: mocks.fetch }));
import { getAvatarHandler } from '../../server/routes/botIntegration/handlers/botData/getAvatarHandler';

const token = '123:synthetic_token_only_for_tests';
const api = 'https://api.telegram.org';
const photos = `${api}/bot${token}/getUserProfilePhotos?user_id=123&limit=1`;
let server: Server;
let origin: string;

beforeAll(async () => {
  const app = express();
  app.get('/:projectId/:userId', getAvatarHandler);
  server = app.listen(0, '127.0.0.1');
  await once(server, 'listening');
  origin = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});

afterAll(async () => {
  server.close();
  await once(server, 'close');
  vi.unstubAllEnvs();
});

beforeEach(() => {
  vi.resetAllMocks();
  vi.stubEnv('TELEGRAM_BOT_API_MODE', 'official');
  mocks.token.mockResolvedValue({ id: 1, token });
});

/**
 * Возвращает фотографию в двух разрешениях, последним Telegram отдаёт наибольшее.
 * @returns Ответ метода получения фотографий.
 */
function photoResponse() {
  return Response.json({ ok: true, result: { total_count: 1, photos: [[{ file_id: 'small' }, { file_id: 'fresh_id' }]] } });
}

describe('аватар бота', () => {
  it('возвращает 404 при недоступности Telegram без запроса getMe или старого адреса', async () => {
    mocks.fetch.mockResolvedValueOnce(Response.json({ ok: false }, { status: 503 }));
    const response = await fetch(`${origin}/1/bot`);
    expect(response.status).toBe(404);
    expect(await response.json()).toEqual({ message: 'Аватарка не найдена' });
    expect(mocks.fetch.mock.calls.map(([url]) => url)).toEqual([photos]);
  });

  it('возвращает 404, когда свежий файл недоступен', async () => {
    mocks.fetch.mockResolvedValueOnce(photoResponse()).mockResolvedValueOnce(new Response(null, { status: 400 }));
    const response = await fetch(`${origin}/2/bot`);
    expect(response.status).toBe(404);
    expect(await response.json()).toEqual({ message: 'Файл недоступен для выбранного бота' });
    expect(mocks.fetch.mock.calls.map(([url]) => url)).toEqual([photos, `${api}/bot${token}/getFile`]);
    expect(JSON.parse(mocks.fetch.mock.calls[1][1].body)).toEqual({ file_id: 'fresh_id' });
  });

  it('передаёт файл через поток, когда Telegram возвращает путь', async () => {
    mocks.fetch.mockResolvedValueOnce(photoResponse())
      .mockResolvedValueOnce(Response.json({ ok: true, result: { file_path: 'photos/avatar.jpg' } }))
      .mockResolvedValueOnce(new Response(new Uint8Array([1, 2]), { headers: { 'content-type': 'image/jpeg' } }));
    const response = await fetch(`${origin}/3/bot`);
    expect(response.status).toBe(200);
    expect(response.headers.get('content-type')).toContain('image/jpeg');
    expect(Buffer.from(await response.arrayBuffer())).toEqual(Buffer.from([1, 2]));
    expect(mocks.fetch.mock.calls.map(([url]) => url)).toEqual([
      photos, `${api}/bot${token}/getFile`, `${api}/file/bot${token}/photos/avatar.jpg`,
    ]);
    expect(JSON.parse(mocks.fetch.mock.calls[1][1].body)).toEqual({ file_id: 'fresh_id' });
  });
});
