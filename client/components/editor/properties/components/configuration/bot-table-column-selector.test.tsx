/** @fileoverview Выбор колонки по букве и пользовательскому заголовку без изменения формата данных. */
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { TableInput } from './bot-table-input';
import { BotTableColumnsProvider } from './bot-table-columns-context';

/** Загружаем настройки в том же формате, который возвращает API таблиц. */
vi.mock('../../../tables/hooks/use-tables-query', () => ({
  useColumnsQuery: () => ({ data: [
    { name: 'B', position: 1, settings: { displayName: 'Баланс' } },
    { name: 'A', position: 0, settings: { displayName: 'telegram_id' } },
  ] }),
}));

afterEach(cleanup);

it.each(['a', 'TELEGRAM_ID'])('сохраняет внутреннее имя колонки при поиске по %s', async query => {
  const change = vi.fn();
  const scroll = Element.prototype.scrollIntoView;
  Element.prototype.scrollIntoView = vi.fn();
  vi.stubGlobal('ResizeObserver', class { observe() {} unobserve() {} disconnect() {} });
  try {
    render(<BotTableColumnsProvider projectId={1} tableId={2}>
      <TableInput value="B" variables={[]} onValueChange={change} />
    </BotTableColumnsProvider>);
    expect(screen.getByTitle('B — Баланс')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Выбрать колонку таблицы' }));
    const search = await screen.findByPlaceholderText('Поиск по букве или имени');
    fireEvent.change(search, { target: { value: query } });
    expect(screen.getByText('A — telegram_id')).toBeTruthy();
    expect(screen.queryByText('B — Баланс')).toBeNull();
    expect(change).not.toHaveBeenCalled();
    fireEvent.keyDown(search, { key: 'Enter' });
    expect(change).toHaveBeenCalledWith('A');
  } finally {
    Element.prototype.scrollIntoView = scroll;
    vi.unstubAllGlobals();
  }
});

it('сохраняет ручной ввод и переменные, не предлагая колонки для значения', () => {
  const change = vi.fn();
  const view = render(<TableInput value="" variables={[]} onValueChange={change} />);
  fireEvent.change(screen.getByRole('textbox'), { target: { value: 'new_column' } });
  expect(change).toHaveBeenCalledWith('new_column');
  expect(screen.getByRole('button', { name: 'Выбрать имя колонки из переменных' })).toBeTruthy();
  view.rerender(<TableInput value="" template variables={[]} onValueChange={change} />);
  expect(screen.queryByRole('button', { name: 'Выбрать колонку таблицы' })).toBeNull();
  expect(screen.getByRole('button', { name: 'Вставить переменную в значение' })).toBeTruthy();
});
