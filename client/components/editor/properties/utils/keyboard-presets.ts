/**
 * @fileoverview Пресеты раскладок клавиатуры
 * @module components/editor/properties/utils/keyboard-presets
 */

import { getMaxKeyboardColumns } from '@shared/keyboard-layout-limits';
import type { KeyboardPreset } from '../types/keyboard-layout';

/** Список доступных пресетов раскладок */
export const KEYBOARD_PRESETS: KeyboardPreset[] = [
  { name: 'Одна колонка', columns: 1, description: 'Вертикальный список' },
  { name: 'Две колонки', columns: 2, description: 'Стандартная сетка' },
  { name: 'Три колонки', columns: 3, description: 'Компактный вид' },
  { name: 'Четыре колонки', columns: 4, description: 'Компактная сетка' },
  /** Дополняет именованные пресеты всеми допустимыми широкими рядами. */
  ...Array.from({ length: getMaxKeyboardColumns('reply') - 4 }, (_, index) => {
    const columns = index + 5;
    return { name: columns + ' колонок', columns, description: '' };
  }),
];

/**
 * Получает пресет по количеству колонок
 * @param columns - Количество колонок
 * @param keyboardType - Тип клавиатуры для выбора допустимых пресетов.
 * @returns Пресет или undefined
 */
export function getPresetByColumns(columns: number, keyboardType?: string): KeyboardPreset | undefined {
  return getKeyboardPresets(keyboardType).find(preset => preset.columns === columns);
}

/**
 * Возвращает пресеты, допустимые для выбранного типа клавиатуры.
 * @param keyboardType - Тип клавиатуры: Inline или Reply.
 * @returns Пресеты с шириной до 8 или 12 колонок.
 */
export function getKeyboardPresets(keyboardType?: string): KeyboardPreset[] {
  return KEYBOARD_PRESETS.filter(preset => preset.columns <= getMaxKeyboardColumns(keyboardType));
}
