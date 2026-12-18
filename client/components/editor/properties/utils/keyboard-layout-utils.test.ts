/** @fileoverview Проверка ширины ручных рядов и положения динамического блока. */
import { describe, expect, it } from 'vitest';
import type { KeyboardLayout } from '../types/keyboard-layout';
import { getKeyboardPresets } from './keyboard-presets';
import { DYNAMIC_BUTTONS_PLACEHOLDER_ID, moveButton, updateLayoutColumns, createLayoutFromButtons, normalizeKeyboardLayout } from './keyboard-layout-utils';

/**
 * Собирает ручную раскладку из указанных рядов.
 * @param rows - Идентификаторы кнопок, распределённые по рядам.
 * @returns Ручная раскладка с исходной шириной в две колонки.
 */
function layoutFrom(...rows: string[][]): KeyboardLayout {
  return { rows: rows.map(buttonIds => ({ buttonIds })), columns: 2, autoLayout: false };
}

describe('Раскладка широкой клавиатуры', () => {
  /** Выбор пресетов отражает предел текущего типа клавиатуры. */
  it('показывает восемь Inline и двенадцать Reply пресетов', () => {
    expect(getKeyboardPresets('inline').map(preset => preset.columns)).toEqual([1, 2, 3, 4, 5, 6, 7, 8]);
    const replyPresets = getKeyboardPresets('reply');
    expect(replyPresets[replyPresets.length - 1]?.columns).toBe(12);
  });

  /** Inline не позволяет добавить девятую кнопку, а Reply сохраняет двенадцать. */
  it('применяет разные пределы ручного переноса', () => {
    const row = Array.from({ length: 8 }, (_, index) => String(index));
    const layout = layoutFrom(['новая'], row);
    expect(moveButton(layout, 'новая', 1, 0, 'inline')).toBe(layout);
    expect(moveButton(layout, 'новая', 1, 0, 'reply').rows[0].buttonIds).toHaveLength(9);
  });

  /** Смена Reply на Inline переносит хвост ряда без потери кнопок. */
  it('нормализует сохранённый ряд при смене типа', () => {
    const row = Array.from({ length: 12 }, (_, index) => String(index));
    const layout = { ...layoutFrom(row), columns: 12 };
    const inline = normalizeKeyboardLayout(layout, 'inline');
    expect(inline.columns).toBe(8);
    expect(inline.rows.map(row => row.buttonIds.length)).toEqual([8, 4]);
    expect(inline.rows.flatMap(row => row.buttonIds)).toEqual(row);
    expect(normalizeKeyboardLayout(layout, 'reply')).toEqual(layout);
  });

  /** Автоматическая раскладка обрабатывает некорректную ширину без бесконечного цикла. */
  it('ограничивает ширину автоматической раскладки', () => {
    const buttons = Array.from({ length: 12 }, (_, index) => ({ id: String(index) })) as any;
    expect(createLayoutFromButtons(buttons, 12, 'inline').rows.map(row => row.buttonIds.length)).toEqual([8, 4]);
    expect(createLayoutFromButtons(buttons, 12, 'reply').rows).toHaveLength(1);
    expect(createLayoutFromButtons(buttons, 0).columns).toBe(1);
  });

  /** Перегруппировка не переносит обычные кнопки через границу динамического блока. */
  it('сохраняет отдельный динамический ряд при смене ширины', () => {
    const buttons = Array.from({ length: 13 }, (_, index) => String(index));
    const dynamic = DYNAMIC_BUTTONS_PLACEHOLDER_ID;
    const layout = layoutFrom(buttons.slice(0, 6), buttons.slice(6), [dynamic], ['после']);
    const result = updateLayoutColumns(layout, [], 12, 'reply');

    expect(result).toEqual({ ...layoutFrom(buttons.slice(0, 12), [buttons[12]], [dynamic], ['после']), columns: 12 });
  });

  /** Попытка добавить тринадцатую кнопку в заполненный ряд безопасно отменяется. */
  it('ограничивает ширину ручного ряда двенадцатью кнопками', () => {
    const buttons = Array.from({ length: 12 }, (_, index) => String(index));
    const layout = layoutFrom(['новая'], buttons);
    expect(moveButton(layout, 'новая', 1, 0, 'reply')).toBe(layout);

    const smaller = layoutFrom(['новая'], buttons.slice(0, 11));
    expect(moveButton(smaller, 'новая', 1, 0, 'reply')).toEqual(layoutFrom(['новая', ...buttons.slice(0, 11)]));
  });

  /** Перетаскивание маркера меняет порядок рядов, сохраняя весь обычный ряд. */
  it('переносит динамический блок целым рядом', () => {
    const dynamic = DYNAMIC_BUTTONS_PLACEHOLDER_ID;
    const layout = layoutFrom([dynamic], ['первая', 'вторая']);

    expect(moveButton(layout, dynamic, 1, 2)).toEqual(layoutFrom(['первая', 'вторая'], [dynamic]));
  });
});
