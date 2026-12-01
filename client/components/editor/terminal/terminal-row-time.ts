/** @fileoverview Общие форматтеры времени строк терминала без создания Intl на каждую строку. */
const time = new Intl.DateTimeFormat('ru-RU', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
const title = new Intl.DateTimeFormat('ru-RU', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', second: '2-digit' });
const day = new Intl.DateTimeFormat('ru-RU', { day: '2-digit', month: 'short' });

/**
 * Форматирует неизменную дату строки для колонок и подсказки.
 * @param date - Исходная дата лога.
 * @param showDate - Нужна ли отдельная строка дня.
 * @returns Готовые подписи с прежним локальным часовым поясом.
 */
export function formatTerminalRowTime(date: Date | undefined, showDate?: boolean) {
  return { time: date ? time.format(date) : '', title: date ? title.format(date) : undefined,
    day: date && showDate ? day.format(date) : '', iso: date?.toISOString() };
}
