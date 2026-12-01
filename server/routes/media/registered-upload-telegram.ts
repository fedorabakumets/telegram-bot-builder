/** @fileoverview Резервная выдача зарегистрированного файла из подтверждённой копии Telegram. */
import type { Request, Response } from 'express';
import { storage } from '../../storages/storage';
import { buildFileIdsByTokenMap } from '../botIntegration/handlers/botData/project-files-tokens';
import { streamTelegramFile } from '../botIntegration/handlers/botData/telegram-file-stream';

/** Идентификаторы записи, доступ к которой уже проверен вызывающим маршрутом. */
interface RegisteredUpload {
  /** Идентификатор медиафайла. */
  id?: number;
  /** Проект исходного файла и токена. */
  projectId?: number;
}

/**
 * Передаёт только file_id, связанный с действующим токеном того же проекта.
 * @param req - Запрос после проверки публичности либо доступа к проекту.
 * @param res - Ответ, в который ещё не отправлены заголовки хранилища.
 * @param file - Уже проверенная запись реестра.
 * @returns Завершение передачи либо ответ об отсутствии доступной копии.
 */
export async function streamRegisteredUploadFromTelegram(req: Request, res: Response, file: RegisteredUpload): Promise<void> {
  if (!file.id || !file.projectId) { res.status(404).end(); return; }
  const [copies, tokens] = await Promise.all([
    buildFileIdsByTokenMap([file.id]), storage.getBotTokensByProject(file.projectId),
  ]);
  const token = tokens.find(item => item.projectId === file.projectId
    && item.isActive !== 0 && item.authorizationError !== 'unauthorized' && copies[file.id!]?.[item.id]);
  if (!token) { res.status(404).end(); return; }
  await streamTelegramFile(req, res, { token: token.token, fileId: copies[file.id][token.id] });
}
