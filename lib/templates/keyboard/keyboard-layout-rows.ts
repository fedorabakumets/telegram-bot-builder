/**
 * @fileoverview Хелперы для разбиения кнопок по строкам keyboardLayout
 * @module templates/keyboard/keyboard-layout-rows
 */

import { MAX_INLINE_KEYBOARD_COLUMNS } from '../../../shared/keyboard-layout-limits';

/** Специальный ID виртуального ряда динамических кнопок */
const DYNAMIC_PLACEHOLDER = '__dynamic__';

/** Прежняя ширина рядов для кнопок без позиции в сохранённой инлайн-раскладке. */
const UNPOSITIONED_INLINE_ROW_WIDTH = 8;

/**
 * Добавляет кнопки явного ряда последовательными группами без потерь.
 * @param rows - Строки, в которые добавляются кнопки.
 * @param buttons - Кнопки в исходном порядке.
 * @param width - Допустимая ширина группы.
 */
function appendButtonRows(rows: any[][], buttons: any[], width: number): void {
  for (let index = 0; index < buttons.length; index += width) {
    rows.push(buttons.slice(index, index + width));
  }
}

/**
 * Нормализует идентификаторы кнопок строки раскладки к массиву.
 * @param buttonIds - Один ID, массив ID или произвольное значение
 * @returns Массив идентификаторов кнопок
 */
function normalizeRowButtonIds(buttonIds: unknown): string[] {
  if (Array.isArray(buttonIds)) {
    return buttonIds.filter((buttonId): buttonId is string => typeof buttonId === 'string');
  }
  return typeof buttonIds === 'string' && buttonIds.trim() ? [buttonIds] : [];
}

/** Строки статических кнопок до и после блока динамических кнопок */
export interface StaticRowsAroundDynamic {
  /** Статические строки до виртуального ряда __dynamic__ */
  staticRowsBefore: any[][];
  /** Статические строки после виртуального ряда __dynamic__ */
  staticRowsAfter: any[][];
}

/**
 * Разбивает массив кнопок на строки вокруг виртуального ряда __dynamic__.
 * @param buttons - Статические кнопки клавиатуры
 * @param keyboardLayout - Раскладка клавиатуры
 * @returns Строки кнопок до и после динамического блока
 */
export function buildStaticRowsAroundDynamic(
  buttons: any[],
  keyboardLayout?: any
): StaticRowsAroundDynamic {
  if (!keyboardLayout?.rows?.length) {
    return { staticRowsBefore: [], staticRowsAfter: [] };
  }

  const dynamicRowIndex = keyboardLayout.rows.findIndex(
    (row: any) => normalizeRowButtonIds(row.buttonIds).includes(DYNAMIC_PLACEHOLDER)
  );
  if (dynamicRowIndex === -1) {
    return { staticRowsBefore: [], staticRowsAfter: [] };
  }

  const buttonMap = new Map(buttons.map((button: any) => [button.id, button]));
  const mentionedIds = new Set<string>();
  const staticRowsBefore: any[][] = [];
  const staticRowsAfter: any[][] = [];

  for (let index = 0; index < keyboardLayout.rows.length; index += 1) {
    const row = keyboardLayout.rows[index];
    const rowButtonIds = normalizeRowButtonIds(row.buttonIds);
    if (rowButtonIds.length === 0 || index === dynamicRowIndex) {
      continue;
    }

    const rowButtons = rowButtonIds
      .filter((buttonId: string) => buttonId !== DYNAMIC_PLACEHOLDER)
      .map((buttonId: string) => {
        mentionedIds.add(buttonId);
        return buttonMap.get(buttonId);
      })
      .filter(Boolean);

    if (rowButtons.length === 0) {
      continue;
    }

    const rows = index < dynamicRowIndex ? staticRowsBefore : staticRowsAfter;
    appendButtonRows(rows, rowButtons, MAX_INLINE_KEYBOARD_COLUMNS);
  }

  const leftoverButtons = buttons.filter((button: any) => !mentionedIds.has(button.id));
  appendButtonRows(staticRowsAfter, leftoverButtons, UNPOSITIONED_INLINE_ROW_WIDTH);

  return { staticRowsBefore, staticRowsAfter };
}
