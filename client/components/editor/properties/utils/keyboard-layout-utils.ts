/**
 * @fileoverview Утилиты для работы с раскладкой клавиатуры
 * @module components/editor/properties/utils/keyboard-layout-utils
 */

import { Button } from '@lib/bot-generator';
import { getMaxKeyboardColumns, normalizeKeyboardColumns } from '@shared/keyboard-layout-limits';
import { KeyboardLayout, KeyboardRow } from '../types/keyboard-layout';

/** Специальный ID для блока динамических кнопок */
export const DYNAMIC_BUTTONS_PLACEHOLDER_ID = '__dynamic__';

/**
 * Создаёт раскладку с блоком динамических кнопок
 * @param buttons - Статические кнопки
 * @param columns - Количество колонок
 * @param dynamicPosition - Позиция динамического блока: 'before' | 'after'
 * @param keyboardType - Тип клавиатуры: Reply допускает до 12 колонок, Inline до 8.
 * @returns Раскладка клавиатуры с виртуальным рядом __dynamic__
 */
export function createLayoutWithDynamic(
  buttons: Button[],
  columns: number,
  dynamicPosition: 'before' | 'after' = 'after',
  keyboardType?: string,
): KeyboardLayout {
  columns = normalizeKeyboardColumns(columns, keyboardType);
  const staticRows: KeyboardRow[] = [];
  for (let i = 0; i < buttons.length; i += columns) {
    staticRows.push({ buttonIds: buttons.slice(i, i + columns).map(b => b.id) });
  }
  const dynamicRow: KeyboardRow = { buttonIds: [DYNAMIC_BUTTONS_PLACEHOLDER_ID] };
  const rows = dynamicPosition === 'before'
    ? [dynamicRow, ...staticRows]
    : [...staticRows, dynamicRow];
  return { rows, columns, autoLayout: false };
}

/**
 * Проверяет, содержит ли раскладка блок динамических кнопок
 * @param layout - Раскладка клавиатуры
 * @returns true если раскладка содержит виртуальный ряд __dynamic__
 */
export function layoutHasDynamic(layout: KeyboardLayout): boolean {
  return layout.rows.some(r => r.buttonIds.includes(DYNAMIC_BUTTONS_PLACEHOLDER_ID));
}

/**
 * Создаёт раскладку из массива кнопок
 * @param buttons - Массив кнопок
 * @param columns - Количество колонок
 * @param keyboardType - Тип клавиатуры для ограничения ширины.
 * @returns Раскладка клавиатуры
 */
export function createLayoutFromButtons(buttons: Button[], columns: number, keyboardType?: string): KeyboardLayout {
  columns = normalizeKeyboardColumns(columns, keyboardType);
  const rows: KeyboardRow[] = [];
  
  for (let i = 0; i < buttons.length; i += columns) {
    const rowButtons = buttons.slice(i, i + columns);
    rows.push({ buttonIds: rowButtons.map(b => b.id) });
  }
  
  return { rows, columns, autoLayout: true };
}

/**
 * Перераскладывает статические кнопки по сторонам от отдельного динамического ряда.
 * @param layout - Текущая раскладка
 * @param buttons - Все кнопки
 * @param newColumns - Новое количество колонок
 * @param keyboardType - Тип клавиатуры для ограничения ширины.
 * @returns Обновлённая раскладка
 */
export function updateLayoutColumns(layout: KeyboardLayout, buttons: Button[], newColumns: number, keyboardType?: string): KeyboardLayout {
  newColumns = normalizeKeyboardColumns(newColumns, keyboardType);
  if (layout.autoLayout) {
    return createLayoutFromButtons(buttons, newColumns, keyboardType);
  }
  
  const rows: KeyboardRow[] = [];
  let buttonIds: string[] = [];
  for (const id of layout.rows.flatMap(row => row.buttonIds)) {
    if (id === DYNAMIC_BUTTONS_PLACEHOLDER_ID) {
      if (buttonIds.length) rows.push({ buttonIds });
      rows.push({ buttonIds: [id] });
      buttonIds = [];
      continue;
    }
    buttonIds.push(id);
    if (buttonIds.length === newColumns) {
      rows.push({ buttonIds });
      buttonIds = [];
    }
  }
  if (buttonIds.length) rows.push({ buttonIds });

  return { rows, columns: newColumns, autoLayout: layout.autoLayout };
}

/**
 * Перемещает кнопку в пределах допустимой ширины и сохраняет динамический блок отдельным рядом.
 * @param layout - Текущая раскладка
 * @param buttonId - ID перемещаемой кнопки
 * @param toRow - Индекс целевого ряда
 * @param toIndex - Позиция в ряду
 * @param keyboardType - Тип клавиатуры для ограничения ручного ряда.
 * @returns Новая раскладка
 */
export function moveButton(layout: KeyboardLayout, buttonId: string, toRow: number, toIndex: number, keyboardType?: string): KeyboardLayout {
  const rows = layout.rows.map(row => ({ ...row, buttonIds: [...row.buttonIds] }));
  const source = rows.find(row => row.buttonIds.includes(buttonId));
  if (!source) return layout;

  const target = rows[toRow];
  const separateRow = buttonId === DYNAMIC_BUTTONS_PLACEHOLDER_ID
    || target?.buttonIds.includes(DYNAMIC_BUTTONS_PLACEHOLDER_ID);
  if (target === source && separateRow) return layout;
  if (target && target !== source && !separateRow && target.buttonIds.length >= getMaxKeyboardColumns(keyboardType)) {
    return layout;
  }

  source.buttonIds.splice(source.buttonIds.indexOf(buttonId), 1);
  if (target && !separateRow) {
    target.buttonIds.splice(toIndex, 0, buttonId);
  } else {
    const rowIndex = target ? toRow + Number(toIndex > 0) : rows.length;
    rows.splice(rowIndex, 0, { buttonIds: [buttonId] });
  }

  return { ...layout, rows: rows.filter(row => row.buttonIds.length > 0), autoLayout: false };
}

/**
 * Ограничивает ширину сохранённых рядов, сохраняя порядок идентификаторов кнопок.
 * @param layout - Исходная раскладка.
 * @param keyboardType - Тип клавиатуры для выбора предела.
 * @returns Раскладка с допустимыми колонками и рядами.
 */
export function normalizeKeyboardLayout(layout: KeyboardLayout, keyboardType?: string): KeyboardLayout {
  const maxColumns = getMaxKeyboardColumns(keyboardType);
  const rows: KeyboardRow[] = [];
  for (const row of layout.rows) {
    for (let index = 0; index < row.buttonIds.length; index += maxColumns) {
      rows.push({ ...row, buttonIds: row.buttonIds.slice(index, index + maxColumns) });
    }
    if (!row.buttonIds.length) rows.push(row);
  }
  return { ...layout, rows, columns: normalizeKeyboardColumns(layout.columns, keyboardType) };
}
