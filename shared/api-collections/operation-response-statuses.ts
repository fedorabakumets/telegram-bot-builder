/** @fileoverview Объявленные статусы ответа операции для настройки ветвления HTTP-ноды. */
import { isObject } from './parser-tree';

/**
 * Нормализует список статусов для импорта и редактора веток.
 * @param statuses - Коды в произвольном порядке, в том числе повторяющиеся.
 * @returns Уникальные точные коды 100–599 по возрастанию, затем диапазоны 1XX–5XX.
 */
export function normalizeHttpResponseStatuses(statuses: Iterable<string>): string[] {
  const exact = new Set<string>(), ranges = new Set<string>();
  for (const status of statuses) {
    if (typeof status !== 'string') continue;
    if (/^[1-5][0-9]{2}$/.test(status)) exact.add(status);
    else if (/^[1-5]XX$/.test(status)) ranges.add(status);
  }
  return [...Array.from(exact).sort(), ...Array.from(ranges).sort()];
}

/**
 * Читает ключи словаря ответов без раскрытия схем и локальных ссылок.
 * @param responses - Раздел responses конкретной операции OpenAPI.
 * @returns Упорядоченные точные коды 100–599, за которыми идут объявленные диапазоны 1XX–5XX.
 */
export function operationResponseStatuses(responses: unknown): string[] {
  if (!isObject(responses)) return [];
  return normalizeHttpResponseStatuses(Object.keys(responses).filter(status => isObject(responses[status])));
}
