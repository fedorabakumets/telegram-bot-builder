/** @fileoverview Синхронизация подтверждённого удаления контактов с состоянием ботов. */
import { invalidateUserData } from './invalidate-user-data';

/** Удаление одной карточки, выбранных пользователей или всех контактов одного бота. */
export interface DeletedContacts {
  /** Токен бота, проверенный в выбранном проекте. */
  tokenId: number;
  /** Для полной очистки бота идентификаторы не задаются. */
  userIds?: string | string[];
}

/**
 * Ограничивает число одновременных запросов к Redis и не прерывает обработку остальных ботов.
 * @param projectId - Проверенный проект.
 * @param scopes - Области очистки после фиксации транзакции.
 * @returns Успешна ли синхронизация всех областей.
 */
export async function invalidateDeletedUsers(projectId: number, scopes: DeletedContacts[]): Promise<boolean> {
  let success = true;
  for (let i = 0; i < scopes.length; i += 4) {
    const results = await Promise.allSettled(scopes.slice(i, i + 4).map(async ({ tokenId, userIds }) => {
      if (Array.isArray(userIds) && !userIds.length) return false;
      return (await invalidateUserData(projectId, tokenId, userIds)).invalidated;
    }));
    if (results.some(result => result.status !== 'fulfilled' || !result.value)) success = false;
  }
  return success;
}
