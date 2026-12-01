/** @fileoverview Проверка публичного просмотра S3 по записи файла. */
import { describe, expect, it, vi } from 'vitest';
import express from 'express';
import session from 'express-session';
import { Readable } from 'node:stream';
import type { AddressInfo } from 'node:net';
import type { StorageBackend } from '../storage-backend';
vi.mock('../../database/db', () => ({ db: {} }));
vi.mock('../../storages/storage', () => ({ storage: {} }));
const recovery = vi.hoisted(() => vi.fn());
vi.mock('../../routes/media/registered-upload-telegram', () => ({ streamRegisteredUploadFromTelegram: recovery }));
const local = vi.hoisted(() => ({ openRuntimeMedia: vi.fn(), resolveRuntimeMedia: vi.fn() }));
vi.mock('../resolve-runtime-media', () => local);
import { createRegisteredUploadsFallback } from '../../routes/media/registered-uploads-fallback';
import { authMiddleware } from '../../telegram/auth-middleware';

/**
 * Собирает тестовое приложение /uploads с S3-заглушкой.
 * @param canAccess - Проверка доступа к приватному файлу
 * @returns App, счётчик get и backend factory
 */
function buildUploadsApp(canAccess: (req: express.Request) => boolean | Promise<boolean>) {
  const calls: string[] = [];
  /** @param id - Идентификатор конфигурации. @returns Тестовый бэкенд. */
  const backend = (id: string): StorageBackend => ({
    configId: id, backend: 's3', name: id, readOnly: true,
    put: async () => { throw new Error('Запись не поддерживается'); },
    putFile: async () => { throw new Error('Запись не поддерживается'); },
    get: async (key: string) => {
      calls.push(`${id}:${key}`);
      if (key === '12/missing.mp4') throw Object.assign(new Error('Нет объекта'), { name: 'NoSuchKey' });
      return Readable.from(['jpeg']);
    },
    delete: async () => { throw new Error('Удаление не поддерживается'); },
    getUrl: key => key,
  });
  const app = express();
  app.use(session({ secret: 'test-session-secret', resave: false, saveUninitialized: false }));
  app.get('/login', (req, res) => { req.session.telegramUser = { id: 12 } as never; res.send('ok'); });
  app.use('/uploads', authMiddleware);
  app.use('/uploads', (req, _res, next) => {
    // Имитация identifyAgent: Bearer agent-ok → владелец 12.
    if (!req.user && req.get('Authorization') === 'Bearer agent-ok') {
      req.user = { id: 12 } as never;
    }
    next();
  });
  app.use('/uploads', createRegisteredUploadsFallback({
    find: async url => url === '/uploads/12/a.jpg'
      ? [{ projectId: 12, isPublic: 1, storageBackend: 's3', storageConfigId: 's3-two', filePath: '12/a.jpg' }]
      : url === '/uploads/12/private.jpg'
        ? [{ projectId: 12, isPublic: 0, storageBackend: 's3', storageConfigId: 's3-two', filePath: '12/private.jpg' }]
        : url === '/uploads/12/missing.mp4'
          ? [{ id: 62, projectId: 12, isPublic: 0, storageBackend: 's3', storageConfigId: 's3-two', filePath: '12/missing.mp4' }]
          : url === '/uploads/12/local.jpg'
            ? [{ id: 63, projectId: 12, isPublic: 1, storageBackend: 'local', storageConfigId: 'local-default', filePath: '12/local.jpg' }]
            : [],
    list: async () => [backend('s3-one'), backend('s3-two')],
    canAccess: async (req) => canAccess(req),
  }));
  app.use('/uploads', (_req, res) => res.status(200).send('local'));
  return { app, calls };
}

describe('публичный просмотр /uploads', () => {
  it('использует резервную копию при отсутствии локального файла', async () => {
    local.openRuntimeMedia.mockRejectedValueOnce(Object.assign(new Error('Нет файла'), { code: 'ENOENT' }));
    recovery.mockImplementationOnce(async (_req, res) => { res.send('recovered'); });
    const { app } = buildUploadsApp(() => false);
    const server = app.listen(0);
    await new Promise<void>(resolve => server.once('listening', resolve));
    try {
      const response = await fetch(`http://127.0.0.1:${(server.address() as AddressInfo).port}/uploads/12/local.jpg`);
      expect(response.status).toBe(200);
      expect(await response.text()).toBe('recovered');
      expect(recovery.mock.calls[0][2]).toMatchObject({ id: 63, projectId: 12 });
    } finally { server.closeAllConnections(); server.close(); recovery.mockReset(); }
  });
  it('восстанавливает отсутствующий объект только после проверки доступа', async () => {
    recovery.mockImplementation(async (_req, res) => { res.status(206).send('telegram'); });
    const { app } = buildUploadsApp(req => req.user?.id === 12);
    const server = app.listen(0);
    await new Promise<void>(resolve => server.once('listening', resolve));
    const url = `http://127.0.0.1:${(server.address() as AddressInfo).port}/uploads/12/missing.mp4`;
    try {
      expect((await fetch(url)).status).toBe(404);
      expect(recovery).not.toHaveBeenCalled();
      const response = await fetch(url, { headers: { Authorization: 'Bearer agent-ok', Range: 'bytes=0-7' } });
      expect(response.status).toBe(206);
      expect(await response.text()).toBe('telegram');
      expect(recovery.mock.calls[0][0].headers.range).toBe('bytes=0-7');
      expect(recovery.mock.calls[0][2]).toMatchObject({ id: 62, projectId: 12 });
    } finally { server.closeAllConnections(); server.close(); recovery.mockReset(); }
  });
  it('читает S3 из записи, без зависимости от активного хранилища', async () => {
    const { app, calls } = buildUploadsApp((req) => req.user?.id === 12);
    const server = app.listen(0);
    await new Promise<void>(resolve => server.once('listening', resolve));
    const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
    try {
      const response = await fetch(`${base}/uploads/12/a.jpg`);
      expect(response.status).toBe(200); expect(await response.text()).toBe('jpeg');
      expect(calls).toEqual(['s3-two:12/a.jpg']);
      expect((await fetch(`${base}/uploads/12/private.jpg`)).status).toBe(404);
      const login = await fetch(`${base}/login`);
      const cookie = login.headers.get('set-cookie')!.split(';')[0];
      const privateResponse = await fetch(`${base}/uploads/12/private.jpg`, { headers: { cookie } });
      expect(privateResponse.status).toBe(200); expect(privateResponse.headers.get('cache-control')).toBe('private');
      expect(await (await fetch(`${base}/uploads/12/unknown.jpg`)).text()).toBe('local');
    } finally { server.closeAllConnections(); server.close(); }
  });

  it('отдаёт приватный файл по Bearer PAT без cookie', async () => {
    const { app, calls } = buildUploadsApp((req) => req.user?.id === 12);
    const server = app.listen(0);
    await new Promise<void>(resolve => server.once('listening', resolve));
    const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
    try {
      expect((await fetch(`${base}/uploads/12/private.jpg`)).status).toBe(404);
      const res = await fetch(`${base}/uploads/12/private.jpg`, {
        headers: { Authorization: 'Bearer agent-ok' },
      });
      expect(res.status).toBe(200);
      expect(await res.text()).toBe('jpeg');
      expect(calls).toEqual(['s3-two:12/private.jpg']);
    } finally { server.closeAllConnections(); server.close(); }
  });
});
