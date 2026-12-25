/** @fileoverview Удаление карточек только в явно подтверждённой области проекта. */
import type { Request, Response } from 'express';
import { z } from 'zod';
import { pool } from '../../database/db';
import { deleteUserDataAtomically } from './delete-user-data-atomically';
import { invalidateDeletedUsers } from './invalidate-deleted-users';

/** Только десятичная запись совпадает с проектом, проверенным в requireProjectAccess. */
const id = z.string().regex(/^[1-9]\d*$/).transform(Number).pipe(z.number().int().max(2147483647));
/** Одновременный выбор отдельного бота и всех ботов запрещён. */
const scope = z.union([
  z.object({ tokenId: id }).strict(),
  z.object({ allBots: z.literal('true') }).strict(),
]);

/**
 * Проверяет выбор бота до удаления и очищает память только после фиксации данных.
 * @param req - Запрос после проверки доступа к проекту.
 * @param res - Результат транзакции и синхронизации.
 * @param kind - Удаление одного пользователя или явно выбранная очистка базы.
 */
export async function deleteUserRecords(req: Request, res: Response, kind: 'one' | 'all'): Promise<void> {
  const project = id.safeParse(kind === 'one' ? req.params.projectId : req.params.id);
  const selected = scope.safeParse(req.query);
  const userId = kind === 'one' ? req.params.userId : undefined;
  if (!project.success || !selected.success || req.body?.tokenId !== undefined || req.body?.allBots !== undefined ||
      (kind === 'one' && (!userId || !/^[1-9]\d*$/.test(userId) || !Number.isSafeInteger(Number(userId))))) {
    res.status(400).json({ message: 'Укажите корректные идентификаторы и выберите бота или все боты проекта' });
    return;
  }
  const projectId = project.data;
  const tokenId = 'tokenId' in selected.data ? selected.data.tokenId : undefined;
  try {
    /** Перечисляем также ботов, у которых пользователь мог сохраниться только в снимке. */
    const { rows } = await pool.query<{ /** Бот выбранного проекта. */ id: number }>(
      'SELECT id FROM bot_tokens WHERE project_id=$1 AND ($2::integer IS NULL OR id=$2)',
      [projectId, tokenId ?? null],
    );
    if (tokenId !== undefined && !rows.length) {
      res.status(404).json({ message: 'Бот не найден в проекте' });
      return;
    }
    const value = await deleteUserDataAtomically(pool, projectId, tokenId, userId);
    const invalidated = await invalidateDeletedUsers(projectId, rows.map(bot => ({ tokenId: bot.id, userIds: userId })));
    if (kind === 'one' && !value.deletedCount) {
      res.status(404).json({ message: 'Пользователь не найден', invalidated });
      return;
    }
    res.json({ ...value, invalidated });
  } catch {
    res.status(500).json({ message: 'Не удалось удалить данные пользователей' });
  }
}
