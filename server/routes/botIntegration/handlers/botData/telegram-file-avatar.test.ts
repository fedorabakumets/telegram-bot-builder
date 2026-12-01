/** @fileoverview Проверки аватаров с актуальным file_id и строгой изоляцией выбранного бота. */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Request, Response } from 'express';
const mocks = vi.hoisted(() => ({ token: vi.fn(), defaultToken: vi.fn(), tokens: vi.fn(), photo: vi.fn(), stream: vi.fn() }));
vi.mock('../../../../storages/storage', () => ({ storage: {
  getBotToken: mocks.token, getDefaultBotToken: mocks.defaultToken, getBotTokensByProject: mocks.tokens,
} }));
vi.mock('../../../userProjectsTokens/handlers/users/bot-user-photo-cache', () => ({ getBotUserPhoto: mocks.photo }));
vi.mock('./telegram-file-stream', () => ({ streamTelegramFile: mocks.stream }));
import { getAvatarHandler } from './getAvatarHandler';

/**
 * Вызывает маршрут с минимальным HTTP-контекстом.
 * @param userId - Пользователь либо псевдоним бота.
 * @param tokenId - Явный выбор токена.
 * @returns Ответ для проверки статуса и передачи потока.
 */
async function avatar(userId = '123', tokenId: unknown = '8') {
  const req = { params: { projectId: '12', userId }, query: tokenId === undefined ? {} : { tokenId } } as unknown as Request;
  const res = { status: vi.fn().mockReturnThis(), json: vi.fn(), destroy: vi.fn() } as unknown as Response;
  await getAvatarHandler(req, res);
  return { req, res };
}
beforeEach(() => {
  vi.resetAllMocks();
  mocks.token.mockResolvedValue({ id: 8, projectId: 12, token: '456:secret', isActive: 1 });
  mocks.tokens.mockResolvedValue([]);
  mocks.photo.mockResolvedValue({ photoFileId: 'fresh-photo' });
});
describe('аватар проекта', () => {
  it('передаёт свежий file_id вместо сохранённого URL', async () => {
    const { req, res } = await avatar();
    expect(mocks.photo).toHaveBeenCalledWith({ projectId: 12, tokenId: 8, token: '456:secret', userId: '123' });
    expect(mocks.stream).toHaveBeenCalledWith(req, res, {
      token: '456:secret', fileId: 'fresh-photo', maxBytes: 5242880, timeoutMs: 10000,
    });
  });
  it('получает фотографию самого бота без getMe', async () => {
    await avatar('bot');
    expect(mocks.photo.mock.calls[0][0].userId).toBe('456');
  });
  it('не заменяет чужой явный токен дефолтным', async () => {
    mocks.token.mockResolvedValue({ id: 8, projectId: 99 });
    const { res } = await avatar();
    expect(res.status).toHaveBeenCalledWith(404);
    expect(mocks.defaultToken).not.toHaveBeenCalled();
    expect(mocks.photo).not.toHaveBeenCalled();
  });
  it('различает отсутствие фотографии и отказ сервиса', async () => {
    mocks.photo.mockResolvedValueOnce({ photoFileId: null }).mockRejectedValueOnce(new Error('secret'));
    expect((await avatar()).res.status).toHaveBeenCalledWith(404);
    const { res } = await avatar();
    expect(res.status).toHaveBeenCalledWith(502);
    expect(JSON.stringify(vi.mocked(res.json).mock.calls)).not.toContain('secret');
  });
  it.each(['8:1', ['8'], '0'])('отклоняет некорректный выбор %s', async tokenId => {
    expect((await avatar('123', tokenId)).res.status).toHaveBeenCalledWith(400);
    expect(mocks.photo).not.toHaveBeenCalled();
  });
});
