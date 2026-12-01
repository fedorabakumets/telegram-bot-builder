/** @fileoverview Статусы загружаются только для непустых проектов; ошибки токенов не считаются пустым списком. */
import type { BotToken } from '@shared/schema';
import type { BotInfo } from '../bot-types';

/** Наблюдаемые поля запроса списка токенов. */
interface TokenResult {
  /** Последний успешный снимок токенов. */ data?: BotToken[];
  /** Ошибка первого чтения допускает независимую проверку runtime-статуса. */ isError: boolean;
}
/**
 * Сохраняет порядок проектов и отдельно вычисляет разрешение запросов статусов.
 * @param results - Состояния списков токенов в порядке проектов.
 * @returns Стабильно разделяемый снимок данных и разрешений.
 */
export function combineBotTokenLoadState(results: TokenResult[]) {
  return { tokens: results.map(result => result.data ?? []),
    statusEnabled: results.map(result => result.isError || (Array.isArray(result.data) && result.data.length > 0)) };
}
/**
 * Отделяет профили от служебных fetching-флагов наблюдателей.
 * @param results - Наблюдатели Telegram-профилей.
 * @returns Сохраняющий индексы снимок профилей.
 */
export function combineBotInfoSnapshots(results: { /** Профиль проекта. */ data?: BotInfo }[]) {
  return results.map(result => result.data);
}
/**
 * Привязывает таймеры разных панелей к одному моменту обновления общего снимка статусов.
 * @param query - Общее состояние запроса React Query.
 * @returns Остаток пятнадцатисекундного интервала; первоначальный запрос выполняет enabled.
 */
export function botStatusRefetchInterval(query: { /** Общий снимок запроса. */ state: {
  /** Время успешного ответа. */ dataUpdatedAt: number;
  /** Ошибка не ускоряет повторные запросы даже при сохранённых данных. */ status?: string;
} }): number {
  if (query.state.status === 'error') return 15000;
  const age = Math.max(0, Date.now() - query.state.dataUpdatedAt);
  return query.state.dataUpdatedAt && age < 15000 ? Math.max(1000, 15000 - age) : 15000;
}
