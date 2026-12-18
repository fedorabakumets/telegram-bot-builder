/** @fileoverview Пределы ширины Inline и Reply клавиатур для редактора и генератора. */

/** Максимальное число кнопок в одном ряду Inline клавиатуры. */
export const MAX_INLINE_KEYBOARD_COLUMNS = 8;

/** Максимальное число кнопок в одном ряду Reply клавиатуры. */
export const MAX_REPLY_KEYBOARD_COLUMNS = 12;

/** Общий верхний предел для схем, которые описывают оба типа клавиатуры. */
export const MAX_KEYBOARD_COLUMNS = MAX_REPLY_KEYBOARD_COLUMNS;

/**
 * Возвращает допустимую ширину ряда для выбранного типа клавиатуры.
 * @param keyboardType - Тип клавиатуры; неизвестный тип использует предел Inline.
 * @returns 12 для Reply и 8 для остальных типов.
 */
export function getMaxKeyboardColumns(keyboardType?: unknown): number {
  return keyboardType === 'reply' ? MAX_REPLY_KEYBOARD_COLUMNS : MAX_INLINE_KEYBOARD_COLUMNS;
}

/**
 * Приводит сохранённое число колонок к допустимой целой ширине.
 * @param value - Число колонок из настроек, в том числе из старого проекта.
 * @param keyboardType - Тип клавиатуры; по умолчанию используется предел Inline.
 * @returns Целое число от 1 до предела выбранного типа или 2 при некорректном числе.
 */
export function normalizeKeyboardColumns(value: unknown, keyboardType?: unknown): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return 2;
  return Math.min(getMaxKeyboardColumns(keyboardType), Math.max(1, Math.trunc(value)));
}
