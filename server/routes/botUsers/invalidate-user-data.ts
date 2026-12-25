/** @fileoverview Сброс переменных и диалогов в Redis после фиксации удаления в PostgreSQL. */
import { getRedisPublisher } from '../../redis/redisClient';
import { invalidateRedis } from './invalidate-redis';
import { userRedisScope } from './user-redis-scope';

/**
 * Проверяет область один раз на бота и обрабатывает список ограниченными порциями.
 * @param projectId - Проверенный проект.
 * @param tokenId - Выбранный бот.
 * @param userId - Контакт, список контактов либо отсутствие для полной очистки бота.
 * @param key - Ключ переменной, null для всех переменных, отсутствие для удаления карточки.
 * @param deletedKeys - Переменные, фактически удалённые из карточки.
 * @returns При ошибке после фиксации возвращает признак неполного сброса.
 */
export async function invalidateUserData(projectId: number, tokenId: number, userId?: string | string[],
  key?: string | null, deletedKeys?: string[]) {
  const failed = { notified: false, invalidated: false };
  try {
    const redis = getRedisPublisher();
    if (!redis) return failed;
    const scope = await userRedisScope(projectId, tokenId);
    if (!scope) return failed;
    const ids = Array.isArray(userId) ? [...new Set(userId)] : [userId ?? '*'];
    if (!ids.length || (userId !== undefined && ids.includes('*'))) return failed;
    let notified = true;
    let invalidated = true;
    for (let offset = 0; offset < ids.length; offset += 64) {
      const part = await Promise.all(ids.slice(offset, offset + 64).map(id =>
        invalidateRedis(redis, { projectId, tokenId, ...scope, userId: id, key, deletedKeys })
          .catch(() => failed)));
      notified = notified && part.every(result => result.notified);
      invalidated = invalidated && part.every(result => result.invalidated);
    }
    return { notified, invalidated };
  } catch {
    return failed;
  }
}
