/** @fileoverview Сравнение авторитетных снимков логов без игнорирования запуска и исправленных строк. */
import type { BotLog } from '@shared/schema';

/**
 * Проверяет все поля записей до преобразования в строки терминала.
 * @param previous - Предыдущий применённый снимок.
 * @param next - Свежий ответ API.
 * @returns Совпадают ли порядок, запуск, содержимое и время всех строк.
 */
export function sameTerminalLogSnapshot(previous: readonly BotLog[], next: readonly BotLog[]): boolean {
  return previous.length === next.length && previous.every((row, index) => {
    const other = next[index];
    return row.id === other.id && row.projectId === other.projectId && row.tokenId === other.tokenId
      && row.launchId === other.launchId && row.content === other.content && row.type === other.type
      && String(row.timestamp) === String(other.timestamp);
  });
}
