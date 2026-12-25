/** @fileoverview Тесты разделения внутренних идентификаторов и очередей Redis. */
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { userRedisScope } from '../botUsers/user-redis-scope';
const storage = vi.hoisted(() => ({ getBotToken: vi.fn(), getEnvVariables: vi.fn() }));
vi.mock('../../database/db', () => ({ pool: { query: async () => ({ rows: [{ owner_id: '6900000001' }] }) } }));
vi.mock('../../storages/storage', () => ({ storage }));
vi.mock('../../bots/railway/railwayConfig', () => ({
  isRailwayProject: (id: number) => id === 8,
  railwayBotEnvDefaults: () => ({ REDIS_URL: 'redis://remote.invalid' }),
}));

beforeEach(() => {
  vi.stubEnv('REDIS_URL', 'redis://panel.invalid/0');
  storage.getBotToken.mockResolvedValue({ projectId: 7, token: '123456:test' });
  storage.getEnvVariables.mockResolvedValue([]);
});
afterEach(() => { vi.unstubAllEnvs(); vi.resetAllMocks(); });

it('выбирает очередь Telegram и отвергает чужой проект или неверный токен', async () => {
  expect(await userRedisScope(7, 42)).toEqual({ telegramBotId: 123456, ownerId: 6900000001 });
  expect(await userRedisScope(8, 42)).toBeNull();
  storage.getBotToken.mockResolvedValue({ projectId: 7, token: 'bad' });
  expect(await userRedisScope(7, 42)).toBeNull();
});

it('не направляет команду в другое хранилище даже на том же сервере', async () => {
  storage.getEnvVariables.mockResolvedValue([{ key: 'REDIS_URL', value: 'redis://panel.invalid/1' }]);
  expect(await userRedisScope(7, 42)).toBeNull();
  storage.getBotToken.mockResolvedValue({ projectId: 8, token: '123456:test' });
  storage.getEnvVariables.mockResolvedValue([]);
  expect(await userRedisScope(8, 42)).toBeNull();
  storage.getEnvVariables.mockResolvedValue([{ key: 'REDIS_URL', value: process.env.REDIS_URL }]);
  expect(await userRedisScope(8, 42)).toEqual({ telegramBotId: 123456, ownerId: 6900000001 });
});
