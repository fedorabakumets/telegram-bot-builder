/** @fileoverview Поток аватара выбранного бота без устаревших URL и буферизации фотографии. */
import type { Request, Response } from 'express';
import { storage } from '../../../../storages/storage';
import { getBotUserPhoto } from '../../../userProjectsTokens/handlers/users/bot-user-photo-cache';
import { parseTelegramFileRequest, resolveTelegramFileToken } from './telegram-file-request';
import { streamTelegramFile } from './telegram-file-stream';

/**
 * Получает актуальный идентификатор фотографии в области выбранного токена.
 * @param req - Запрос после проверки доступа к проекту.
 * @param res - Ответ с фотографией либо причиной её недоступности.
 * @returns Завершение передачи без сохранения файлового URL Telegram.
 */
export async function getAvatarHandler(req: Request, res: Response): Promise<void> {
  /** Передаёт только проверяемые поля, не подменяя полный объект Express-запроса. */
  const input = parseTelegramFileRequest({ params: req.params, body: req.body,
    query: { ...req.query, fileId: 'avatar' } });
  const userId = req.params.userId;
  if (!input || (userId !== 'bot' && !/^[1-9]\d{0,15}$/.test(userId))) {
    res.status(400).json({ message: 'Неверные параметры аватара' }); return;
  }
  try {
    /** Числовой ID бота поддерживает старые ссылки без явного tokenId. */
    const tokens = input.tokenId === null && userId !== 'bot'
      ? await storage.getBotTokensByProject(input.projectId) : [];
    const token = tokens.find(item => item.token.split(':')[0] === userId)
      ?? await resolveTelegramFileToken(input);
    if (!token || token.isActive === 0 || token.authorizationError === 'unauthorized') {
      res.status(404).json({ message: 'Бот недоступен' }); return;
    }
    const { photoFileId } = await getBotUserPhoto({
      projectId: input.projectId, tokenId: token.id, token: token.token,
      userId: userId === 'bot' ? token.token.split(':')[0] : userId,
    });
    if (!photoFileId) { res.status(404).json({ message: 'Аватарка не найдена' }); return; }
    await streamTelegramFile(req, res, {
      token: token.token, fileId: photoFileId, maxBytes: 5 * 1024 * 1024, timeoutMs: 10_000,
    });
  } catch {
    if (!res.headersSent && !res.destroyed) {
      res.status(502).json({ message: 'Не удалось получить аватарку' });
    } else if (!res.destroyed) res.destroy();
  }
}
