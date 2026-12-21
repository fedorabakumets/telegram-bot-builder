/** @fileoverview Проверка синхронизации названия параллельно с обработкой входящего сообщения. */
import { expect, it, vi } from 'vitest';
import { syncGroupHandler } from '../botIntegration/handlers/groups/syncGroupHandler';

const mocks = vi.hoisted(() => ({ lookup: vi.fn(), create: vi.fn(), update: vi.fn(), access: vi.fn(), fetch: vi.fn() }));
vi.mock('../../storages/storage', () => ({ storage: {
  getBotToken: async () => ({ id: 9, projectId: 1, token: 'test' }),
  getBotGroupByProjectAndGroupId: mocks.lookup, createBotGroup: mocks.create, updateBotGroup: mocks.update,
} }));
vi.mock('../../utils/telegram-proxy', () => ({ fetchWithProxy: mocks.fetch }));
vi.mock('../../utils/telegram-api-url', () => ({ getTelegramApiBaseUrl: () => 'https://example.invalid' }));
vi.mock('../dialogs/access-store', () => ({ saveChatAccess: mocks.access }));
vi.mock('../utils/resolve-request-token', () => ({ getRequestTokenId: () => 9 }));

/** Выполняет синхронизацию с имитацией ответа Telegram. */
async function sync(title: string) {
  mocks.fetch.mockResolvedValueOnce({ ok: true, json: async () => ({ ok: true, result: { title, type: 'supergroup' } }) });
  const res = { json: vi.fn(), status: vi.fn().mockReturnThis() };
  await syncGroupHandler({ params: { projectId: '1', groupId: '-123' }, query: { tokenId: '9' } } as never, res as never);
  return res.json;
}

/** Запись от обработчика сообщений могла появиться после первого чтения. */
it('получает сохранённое параллельно название для того же токена', async () => {
  const group = { id: 2, name: 'Чат' };
  mocks.lookup.mockResolvedValueOnce(undefined).mockResolvedValueOnce(group);
  mocks.create.mockRejectedValueOnce({ code: '23505' });
  expect(await sync('Чат')).toHaveBeenCalledWith({ synced: true, group });
  expect(mocks.lookup).toHaveBeenLastCalledWith(1, '-123', 9);
  expect(mocks.access).toHaveBeenLastCalledWith(1, 9, '-123', 'available');
});

/** Отсутствие названия не должно приводить к замене его числовым идентификатором. */
it('сохраняет известное название при пустом ответе', async () => {
  mocks.lookup.mockResolvedValueOnce({ id: 2, name: 'Чат' });
  await sync('  ');
  expect(mocks.update).toHaveBeenCalledWith(2, expect.objectContaining({ name: 'Чат' }));
});
