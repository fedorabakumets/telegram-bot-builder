/** @fileoverview Контекст межлистовых ссылок для однократной миграции узлов холста. */
import type { CanvasSheet } from '@shared/schema';

/**
 * Передаёт соседние узлы только для проверки связей при загрузке.
 * @param sheets - Листы текущего снимка проекта.
 * @param active - Лист, который будет показан на холсте.
 * @returns Узлы холста и отдельный список узлов остальных листов.
 */
export function sheetForEditor(sheets: CanvasSheet[], active: CanvasSheet) {
  const otherNodes = sheets.filter(sheet => sheet.id !== active.id).flatMap(sheet => sheet.nodes);
  return { nodes: active.nodes, otherNodes };
}
