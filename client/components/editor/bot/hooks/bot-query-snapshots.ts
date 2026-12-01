/** @fileoverview Стабильные снимки списков ботов для нескольких наблюдателей одного кэша. */
import type { BotToken } from '@shared/schema';
import type { BotStatusResponse } from '../bot-types';

/** Результат запроса токенов, необходимый для общего снимка. */
interface TokenResult {
  /** Сохранённые токены проекта. */
  data?: BotToken[];
}
/** Результат запроса статусов с ручным безопасным обновлением. */
interface StatusResult {
  /** Сохранённые статусы проекта. */
  data?: { /** Статусы выбранного проекта. */ statuses: BotStatusResponse[] };
  /** Обновление без отмены уже запущенного запроса. */
  refetch: (options?: { /** Отменять предыдущий запрос. */ cancelRefetch?: boolean }) => Promise<unknown>;
}

/**
 * Сохраняет пустые проекты, чтобы индексы токенов не сдвигались.
 * @param results - Результаты наблюдателей в порядке проектов.
 * @returns Снимок для структурного разделения React Query.
 */
export function combineTokenSnapshots(results: TokenResult[]): BotToken[][] {
  return results.map(result => Array.isArray(result.data) ? result.data : []);
}

/**
 * Отделяет данные статусов от служебных изменений состояния загрузки.
 * @param results - Результаты наблюдателей проектов.
 * @returns Статусы и стабильные команды обновления.
 */
export function combineStatusSnapshots(results: StatusResult[]) {
  return { statuses: results.flatMap(result => result.data?.statuses ?? []), refetch: results.map(result => result.refetch) };
}
