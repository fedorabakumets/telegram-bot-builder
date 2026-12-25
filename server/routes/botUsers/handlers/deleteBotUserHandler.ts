/** @fileoverview Атомарное удаление одного пользователя и сохранённых сообщений. */
import type { Request, Response } from 'express';
import { deleteUserRecords } from '../delete-user-records';
/** Удаляет выбранного пользователя без подстановки бота по умолчанию.
 * @param req - Авторизованный запрос пользователя.
 * @param res - Ответ с результатом очистки.
 */
export async function deleteBotUserHandler(req: Request, res: Response): Promise<void> {
  await deleteUserRecords(req, res, 'one');
}
