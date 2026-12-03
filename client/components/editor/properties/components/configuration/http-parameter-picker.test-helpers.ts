/** @fileoverview Управление настоящим списком параметров коллекции в тестах панели HTTP-запроса. */
import { fireEvent, screen, within } from '@testing-library/react';
import { afterAll, beforeAll, vi } from 'vitest';

/** JSDOM не реализует прокрутку активного пункта при клавиатурном раскрытии Radix. */
const needsScroll = typeof Element.prototype.scrollIntoView !== 'function';
beforeAll(() => {
  if (needsScroll) Object.defineProperty(Element.prototype, 'scrollIntoView', { configurable: true, value: vi.fn() });
});
afterAll(() => {
  if (needsScroll) Reflect.deleteProperty(Element.prototype, 'scrollIntoView');
});

/**
 * Раскрывает нужную секцию с клавиатуры и ограничивает поиск фактическим списком в портале.
 * @param location - Раздел query-параметров или HTTP-заголовков.
 * @returns Средства поиска внутри видимого списка.
 */
export async function openParameterPicker(location: 'query' | 'header') {
  const name = location === 'query' ? 'Добавить query-параметр из коллекции' : 'Добавить заголовок из коллекции';
  fireEvent.keyDown(screen.getByRole('combobox', { name }), { key: 'ArrowDown' });
  return within(await screen.findByRole('listbox'));
}
