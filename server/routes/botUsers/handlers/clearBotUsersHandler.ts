/** @fileoverview Удаление базы выбранного проекта с транзакционным подтверждением. */
import type { Request, Response } from 'express';
import { deleteUserRecords } from '../delete-user-records';
/** Удаляет данные только после явного выбора области.
 * @param req - Авторизованный запрос очистки.
 * @param res - Ответ с результатом очистки.
 */
export async function clearBotUsersHandler(req: Request, res: Response): Promise<void> {
  await deleteUserRecords(req, res, 'all');
}
