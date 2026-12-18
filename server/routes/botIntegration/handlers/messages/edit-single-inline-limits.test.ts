/** @fileoverview Проверка ограничения Inline-рядов при отправке и редактировании без Telegram. */
import { describe, expect, it, vi } from 'vitest';

vi.mock('./media-reference-security', () => ({ assertRemoteMediaReference: vi.fn() }));
vi.mock('./owned-media-content', () => ({ assertOwnedMediaAvailable: vi.fn(), readOwnedMediaBuffer: vi.fn() }));
vi.mock('./telegram-message-limiter', () => ({ waitForTelegramMessages: vi.fn() }));
vi.mock('../../../../utils/telegram-proxy', () => ({ fetchWithProxy: vi.fn() }));

import { buildInlineKeyboard } from './send-telegram-message';
import { resolveEditKeyboard } from './resolve-edit-keyboard';

/** Двенадцать разных кнопок позволяют обнаружить потерю элементов и порядка. */
const buttons = Array.from({ length: 12 }, (_, index) => ({ id: String(index), text: `Кнопка ${index}` }));

describe('Ограничение Inline в HTTP-отправке', () => {
  /** Нулевая, завышенная и некорректная ширина не разрешают ряд шире восьми. */
  it.each([undefined, 0, 12, 99, NaN, Infinity, -1])('переносит все кнопки при ширине %s', (width) => {
    const rows = buildInlineKeyboard(buttons, width).inline_keyboard;
    expect(rows.map((row) => row.length)).toEqual([8, 4]);
    expect(rows.flat().map((button) => button.text)).toEqual(buttons.map((button) => button.text));
  });

  /** Пользовательская узкая раскладка сохраняется, дробная ширина округляется вниз. */
  it.each([3, 3.9])('сохраняет узкую раскладку %s', (width) => {
    expect(buildInlineKeyboard(buttons, width).inline_keyboard.map((row) => row.length)).toEqual([3, 3, 3, 3]);
  });
});

describe('Ограничение сохранённой Inline-клавиатуры', () => {
  /** Изменение текста сохраняет поля и исходный порядок всех кнопок. */
  it('разбивает сырой ряд 12 на 8 + 4 и сохраняет следующий ряд', () => {
    const wide = buttons.map((button) => ({ text: button.text, callback_data: button.id, style: 'success' }));
    const next = [{ text: 'Ссылка', url: 'https://example.org' }];
    const saved = { reply_markup: { inline_keyboard: [wide, next] } };
    const rows = resolveEditKeyboard(saved).replyMarkup.inline_keyboard;
    expect(rows.map((row) => row.length)).toEqual([8, 4, 1]);
    expect(rows.flat()).toEqual([...wide, ...next]);
    expect(saved.reply_markup.inline_keyboard[0]).toHaveLength(12);
  });

  /** Новые кнопки проходят через тот же ограничитель; пустой массив снимает клавиатуру. */
  it('нормализует новые кнопки и сохраняет явное удаление', () => {
    expect(resolveEditKeyboard({}, buttons, 12).replyMarkup.inline_keyboard.map((row) => row.length)).toEqual([8, 4]);
    expect(resolveEditKeyboard({ buttons }, []).replyMarkup.inline_keyboard).toEqual([]);
  });
});
