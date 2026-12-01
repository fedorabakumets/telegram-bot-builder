/** @fileoverview Проверка выбора подтверждённой копии Telegram в пределах исходного проекта. */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Request, Response } from 'express';
const mocks = vi.hoisted(() => ({ tokens: vi.fn(), copies: vi.fn(), stream: vi.fn() }));
vi.mock('../../storages/storage', () => ({ storage: { getBotTokensByProject: mocks.tokens } }));
vi.mock('../../routes/botIntegration/handlers/botData/project-files-tokens', () => ({ buildFileIdsByTokenMap: mocks.copies }));
vi.mock('../../routes/botIntegration/handlers/botData/telegram-file-stream', () => ({ streamTelegramFile: mocks.stream }));
import { streamRegisteredUploadFromTelegram } from '../../routes/media/registered-upload-telegram';

beforeEach(() => {
  vi.resetAllMocks();
  mocks.tokens.mockResolvedValue([
    { id: 1, projectId: 12, token: 'disabled', isActive: 0 },
    { id: 2, projectId: 13, token: 'foreign', isActive: 1 },
    { id: 3, projectId: 12, token: 'current', isActive: 1 },
  ]);
  mocks.copies.mockResolvedValue({ 62: { 1: 'old', 2: 'other', 3: 'copy' } });
});
describe('резервная выдача Telegram', () => {
  it('выбирает активный токен исходного проекта с подтверждённым file_id', async () => {
    const req = {} as Request;
    const res = {} as Response;
    await streamRegisteredUploadFromTelegram(req, res, { id: 62, projectId: 12 });
    expect(mocks.stream).toHaveBeenCalledWith(req, res, { token: 'current', fileId: 'copy' });
  });
  it('не использует идентификатор файла другого бота при отсутствии копии', async () => {
    mocks.copies.mockResolvedValue({ 62: { 1: 'disabled-copy', 2: 'foreign-copy' } });
    const res = { status: vi.fn().mockReturnThis(), end: vi.fn() } as unknown as Response;
    await streamRegisteredUploadFromTelegram({} as Request, res, { id: 62, projectId: 12 });
    expect(res.status).toHaveBeenCalledWith(404);
    expect(mocks.stream).not.toHaveBeenCalled();
  });
});
