/** @fileoverview Проверка набора имён колонок в операциях вставки и создания или обновления. */
import { useState } from 'react';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it } from 'vitest';
import { BotTableRowSection } from './bot-table-row-section';

afterEach(cleanup);

/**
 * Повторяет обновление данных узла после каждого изменения поля.
 * @returns Редактор с текущим содержимым строки
 */
function RowEditor() {
  const [row, setRow] = useState({ field_1: '{user_id}', id: '42' } as Record<string, string>);
  return <>
    <BotTableRowSection row={row} onChange={setRow} />
    <output>{JSON.stringify(row)}</output>
  </>;
}

it.each(['telegram_id', 'id_bookings'])('сохраняет фокус и соседнюю колонку при вводе %s', name => {
  render(<RowEditor />);
  const input = screen.getAllByPlaceholderText('колонка')[0] as HTMLInputElement;
  input.focus();
  fireEvent.change(input, { target: { value: '' } });
  for (const char of name) {
    expect(document.activeElement === input).toBe(true);
    fireEvent.change(input, { target: { value: input.value + char } });
  }
  expect(input.value).toBe(name);
  expect(JSON.parse(screen.getByRole('status').textContent!)).toEqual({ [name]: '{user_id}', id: '42' });
});
