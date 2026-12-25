/** @fileoverview Точечное удаление переменных одного пользователя без изменения переписки. */
import type { Request, Response } from 'express';
import { z } from 'zod';
import { pool } from '../../../database/db';
import { getRedisPublisher } from '../../../redis/redisClient';

/** Удаление всех ключей требует явного флага, отсутствие ключа недостаточно. */
const tokenId = z.number().int().positive().max(2147483647);
const command = z.union([
  z.object({ tokenId, all: z.literal(true) }).strict(),
  z.object({ tokenId, key: z.string().refine(key =>
    !key.includes('\0') && !['__fsm_state__', '__fsm_data__'].includes(key)) }).strict(),
]);

/**
 * Удаляет ключ или все переменные, сохраняя состояние диалога, затем уведомляет бота.
 * @param req - Запрос после проверки доступа к проекту.
 * @param res - Результат записи и наличие подписчика в Redis.
 */
export async function deleteVariables(req: Request, res: Response): Promise<void> {
  const projectId = Number(req.params.projectId);
  const userId = req.params.userId;
  const parsed = command.safeParse(req.body);
  if (!parsed.success || !Number.isSafeInteger(projectId) || projectId < 1 ||
      !/^[1-9]\d*$/.test(userId) || !Number.isSafeInteger(Number(userId))) {
    res.status(400).json({ message: 'Некорректная область удаления переменных' });
    return;
  }
  const { tokenId } = parsed.data;
  const key = 'key' in parsed.data ? parsed.data.key : null;
  try {
    /** Одна операция над актуальным JSON сохраняет параллельные изменения других ключей. */
    const result = await pool.query(`
      UPDATE bot_users AS u SET user_data = CASE WHEN $4::text IS NULL THEN
        (SELECT COALESCE(jsonb_object_agg(k,v),'{}'::jsonb) FROM jsonb_each(u.user_data) AS vars(k,v)
          WHERE k IN ('__fsm_state__','__fsm_data__'))
        ELSE u.user_data - $4::text END
      WHERE project_id=$1 AND token_id=$2 AND user_id=$3 AND jsonb_typeof(user_data)='object'
        AND EXISTS (SELECT 1 FROM bot_tokens t WHERE t.id=u.token_id AND t.project_id=u.project_id)
      `, [projectId, tokenId, userId, key]);
    if (!result.rowCount) {
      res.status(404).json({ message: 'Запись пользователя у выбранного бота не найдена' });
      return;
    }
  } catch {
    res.status(500).json({ message: 'Не удалось удалить переменные' });
    return;
  }
  /** Сбой уведомления после записи не должен приводить к повторному удалению. */
  let notified = false;
  try {
    const count = await getRedisPublisher()?.publish(`variables:delete:${projectId}:${tokenId}`,
      JSON.stringify({ userId, key }));
    notified = (count ?? 0) > 0;
  } catch { notified = false; }
  res.json({ deleted: true, notified });
}
