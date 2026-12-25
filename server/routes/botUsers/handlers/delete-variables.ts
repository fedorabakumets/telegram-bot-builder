/** @fileoverview Точечное удаление переменных одного пользователя без изменения переписки. */
import type { Request, Response } from 'express';
import { deleteVariableCommand } from '../../../../shared/delete-variable-command';
import { pool } from '../../../database/db';
import { invalidateUserData } from '../invalidate-user-data';
import { deleteVariableSql } from '../delete-variable-sql';

/**
 * Удаляет ключ или все переменные, сохраняя состояние диалога, затем уведомляет бота.
 * @param req - Запрос после проверки доступа к проекту.
 * @param res - Результат записи и наличие подписчика в Redis.
 */
export async function deleteVariables(req: Request, res: Response): Promise<void> {
  const projectId = Number(req.params.projectId);
  const userId = req.params.userId;
  const parsed = deleteVariableCommand.safeParse(req.body);
  if (!parsed.success || !/^[1-9]\d*$/.test(req.params.projectId) || !Number.isSafeInteger(projectId) || projectId < 1 ||
      !/^[1-9]\d*$/.test(userId) || !Number.isSafeInteger(Number(userId))) {
    res.status(400).json({ message: 'Некорректная область удаления переменных' });
    return;
  }
  const { tokenId } = parsed.data;
  const key = 'key' in parsed.data ? parsed.data.key : null;
  let deletedKeys: string[];
  try {
    /** Одна операция над актуальным JSON сохраняет параллельные изменения других ключей. */
    const result = await pool.query(deleteVariableSql, [projectId, tokenId, userId, key]);
    if (!result.rowCount) {
      res.status(404).json({ message: 'Запись пользователя у выбранного бота не найдена' });
      return;
    }
    deletedKeys = result.rows[0].keys;
  } catch {
    res.status(500).json({ message: 'Не удалось удалить переменные' });
    return;
  }
  /** Отдельно показываем состояние записи и очистки памяти после фиксации в базе. */
  const status = await invalidateUserData(projectId, tokenId, userId, key, deletedKeys);
  res.json({ deleted: true, ...status });
}
