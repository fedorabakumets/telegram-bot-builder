/**
 * @fileoverview Нормализация готовых размеров рядов при повторной отрисовке выбора.
 */
import { getMaxKeyboardColumns } from '@shared/keyboard-layout-limits';

/**
 * Разбивает числовые размеры рядов без потери кнопок и сохраняет формат вызова.
 * @param code - Список размеров либо готовый вызов builder.adjust.
 * @param keyboardType - Тип повторно отправляемой клавиатуры.
 * @returns Код с допустимыми размерами рядов; выражения оставляются без изменений.
 */
export function normalizeMultiSelectAdjust(code: string | undefined, keyboardType: 'inline' | 'reply'): string | undefined {
  if (!code) return code;
  const call = code.match(/^builder\.adjust\(([^()]*)\)$/);
  const sizes = call ? call[1] : code;
  if (!/^\s*\d+(?:\s*,\s*\d+)*\s*$/.test(sizes)) return code;
  const limit = getMaxKeyboardColumns(keyboardType);
  const widths = sizes.split(',').flatMap(value => {
    const count = Number(value.trim());
    return Array.from({ length: Math.ceil(count / limit) }, (_, index) => Math.min(limit, count - index * limit));
  });
  const result = widths.join(', ');
  return call ? `builder.adjust(${result})` : result;
}
