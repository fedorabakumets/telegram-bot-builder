/** @fileoverview Уникальные семантические ключи межлистовых SVG-линий. */
import type { CrossSheetLink } from '../canvas/utils/collect-cross-sheet-links';

/**
 * Различает оба конца связи; порядковый суффикс нужен только полностью одинаковым связям.
 * Фиксированный исход HTTP различает две строки одной карточки.
 * @returns Генератор ключей для одного набора линий.
 */
export function createPortalLineKey() {
  const occurrences = new Map<string, number>();
  /**
   * Возвращает ключ без неоднозначности разделителей в пользовательских идентификаторах.
   * @param direction - Направление относительно текущего листа.
   * @param sheetId - Идентификатор портала.
   * @param link - Исходная межлистовая связь.
   * @returns Уникальный ключ линии.
   */
  return (direction: string, sheetId: string, link: CrossSheetLink): string => {
    const identity = JSON.stringify([direction, sheetId, link.sourceNodeId, link.targetNodeId, link.connectionType, ...(link.httpPort ? [link.httpPort] : [])]);
    const occurrence = occurrences.get(identity) ?? 0;
    occurrences.set(identity, occurrence + 1);
    return `${identity}:${occurrence}`;
  };
}
