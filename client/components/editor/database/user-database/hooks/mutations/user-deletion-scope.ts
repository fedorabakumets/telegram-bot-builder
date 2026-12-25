/** @fileoverview Явный выбор области удаления пользователей и проверка очистки памяти. */
import { buildUsersApiUrl } from '../../../utils/build-users-api-url';

/** Удаление подтверждённой карточки в одном боте или во всём проекте. */
export interface DeleteUserTarget {
  /** Идентификатор пользователя Telegram. */
  userId: string;
  /** Явный выбор проекта исключает переход ко всем ботам при потере токена. */
  bot: number | 'all';
}

/**
 * Формирует запрос удаления без неявного перехода к боту по умолчанию.
 * @param path - Адрес операции без параметров.
 * @param bot - Точный идентификатор бота или явный выбор всех ботов.
 * @returns Адрес с подтверждённой областью.
 */
export function userDeletionUrl(path: string, bot: DeleteUserTarget['bot']) {
  if (bot === 'all') return buildUsersApiUrl(path, null, { allBots: 'true' });
  if (!Number.isSafeInteger(bot) || bot <= 0) throw new Error('Выберите бота для удаления');
  return buildUsersApiUrl(path, bot);
}

/** Предупреждение при успешном удалении из базы и недоступности памяти бота. */
export const incompleteReset = 'Данные удалены из базы, но в памяти бота могли остаться старые значения.';
