/** @fileoverview Удалённое содержимое проекта не меняет выбранный в этой вкладке лист. */
import type { BotDataWithSheets } from '@shared/schema';

/**
 * Применяет локальный выбор к входящим листам, не меняя содержимое удалённого снимка.
 * @param data - Новое подтверждённое или live-содержимое проекта.
 * @param urlSheetId - Резервный выбор листа в адресе текущей вкладки.
 * @param currentSheetId - Текущий локальный лист, включая ещё не отражённую в URL навигацию.
 * @returns Снимок с действительным локальным выбором либо корректным резервным листом.
 */
export function preserveLocalSheet(data: BotDataWithSheets, urlSheetId?: string | null, currentSheetId?: string | null): BotDataWithSheets {
  const activeSheetId = [currentSheetId, urlSheetId, data.activeSheetId]
    .find(id => id && data.sheets.some(sheet => sheet.id === id)) ?? data.sheets[0]?.id;
  return activeSheetId === data.activeSheetId ? data : { ...data, activeSheetId };
}
