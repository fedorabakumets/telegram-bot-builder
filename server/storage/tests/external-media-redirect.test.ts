/** @fileoverview Проверяет повторную проверку адресов перенаправления и закрепление DNS. */
import { EventEmitter } from 'node:events';
import { beforeEach, describe, expect, it, vi } from 'vitest';
const fake = vi.hoisted(() => ({ lookup: vi.fn(), request: vi.fn() }));
vi.mock('node:dns/promises', () => ({ lookup: fake.lookup }));
vi.mock('node:http', () => ({ default: { request: fake.request } }));
import { safeExternalRequest } from '../../utils/safe-external-request';

beforeEach(() => { vi.clearAllMocks(); fake.lookup.mockResolvedValue([{ address: '8.8.8.8', family: 4 }]); });
describe('Перенаправления внешнего медиа', () => {
  it('проверяет цель redirect и не обращается к localhost', async () => {
    fake.request.mockImplementation((_options, callback) => {
      const request = new EventEmitter() as EventEmitter & { end: () => void };
      request.end = () => callback({ statusCode: 302, headers: { location: 'http://127.0.0.1/private' }, resume: vi.fn() });
      return request;
    });
    await expect(safeExternalRequest('http://example.com/file', 'GET')).rejects.toThrow(/Внутренние адреса/);
    expect(fake.request).toHaveBeenCalledTimes(1);
  });
  it('фиксирует проверенный DNS-адрес для соединения', async () => {
    fake.request.mockImplementation((options, callback) => {
      /** Подключение идёт напрямую по проверенному адресу без повторного DNS. */
      expect(options).toMatchObject({
        hostname: '8.8.8.8', family: 4, path: '/file', headers: { Host: 'example.com' }, agent: false,
      });
      expect(options.lookup).toBeUndefined();
      const request = new EventEmitter() as EventEmitter & { end: () => void };
      request.end = () => callback({ statusCode: 200, headers: {} });
      return request;
    });
    const { response } = await safeExternalRequest('http://example.com/file', 'GET');
    expect(response.statusCode).toBe(200);
    expect(fake.request).toHaveBeenCalledTimes(1);
    expect(fake.lookup).toHaveBeenCalledTimes(1);
  });
  it('отклоняет DNS с хотя бы одним внутренним адресом', async () => {
    fake.lookup.mockResolvedValue([{ address: '8.8.8.8', family: 4 }, { address: '10.0.0.2', family: 4 }]);
    await expect(safeExternalRequest('http://example.com/file', 'GET')).rejects.toThrow(/Внутренние адреса/);
    expect(fake.request).not.toHaveBeenCalled();
  });
});
