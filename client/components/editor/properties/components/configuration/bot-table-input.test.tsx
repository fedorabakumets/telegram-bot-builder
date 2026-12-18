/** @fileoverview Проверка выбора имён колонок и подстановки переменных в данные таблицы. */
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { TableInput } from './bot-table-input';

afterEach(cleanup);

it.each([false, true])('выбирает переменную из меню, режим шаблона %s', async template => {
  const change = vi.fn();
  /** Переменная из таблицы бронирований доступна в обоих режимах ввода. */
  render(<TableInput value="до XX после" template={template} onValueChange={change}
    variables={[{ name: 'booking_id', nodeId: 'n1', nodeType: 'table' }]} />);
  const input = screen.getByRole('textbox') as HTMLInputElement;
  input.focus();
  input.setSelectionRange(3, 5);
  fireEvent.keyDown(screen.getByRole('button'), { key: 'Enter' });
  fireEvent.click(await screen.findByText(/booking_id/));
  expect(change).toHaveBeenCalledWith(template ? 'до {booking_id} после' : 'booking_id');
});
