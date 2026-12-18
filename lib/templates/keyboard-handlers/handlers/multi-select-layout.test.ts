/** @fileoverview Проверка размеров рядов повторной отрисовки множественного выбора. */
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { normalizeMultiSelectAdjust } from './multi-select-layout';

describe('normalizeMultiSelectAdjust', () => {
  /** Старый inline ряд делится без потери размеров следующих рядов. */
  it('разбивает inline ряд на восемь и остаток', () => {
    assert.equal(normalizeMultiSelectAdjust('12, 3', 'inline'), '8, 4, 3');
  });
  /** Reply допускает двенадцать кнопок и делит более длинные ряды. */
  it('сохраняет Reply шириной двенадцать', () => {
    assert.equal(normalizeMultiSelectAdjust('builder.adjust(12, 13)', 'reply'), 'builder.adjust(12, 12, 1)');
  });
  /** Выражения оптимальной раскладки не изменяются числовым нормализатором. */
  it('сохраняет выражение и отсутствие раскладки', () => {
    assert.equal(normalizeMultiSelectAdjust('optimal_columns', 'inline'), 'optimal_columns');
    assert.equal(normalizeMultiSelectAdjust(undefined, 'reply'), undefined);
  });
});
