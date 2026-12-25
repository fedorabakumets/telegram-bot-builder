/** @fileoverview Проверка выбора и редактирования режима форматирования массива. */
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { AssignmentRow, type Assignment } from './assignment-row';

afterEach(cleanup);

/**
 * Создаёт строку с настройками переменной пользователей.
 * @param assignment - Данные присваивания из проекта.
 * @returns Обработчик изменений для проверки записываемых полей.
 */
function renderRow(assignment: Assignment) {
  const onChange = vi.fn();
  render(<AssignmentRow assignment={assignment} onChange={onChange}
    canRemove={false} onRemove={vi.fn()} textVariables={[]} />);
  return onChange;
}

it('предлагает форматирование массива в списке режимов', async () => {
  const scroll = Element.prototype.scrollIntoView;
  Element.prototype.scrollIntoView = vi.fn();
  try {
    const change = renderRow({ id: 'list', variable: 'users', mode: 'text', value: '' });
    expect(screen.queryByLabelText('Шаблон одного элемента')).toBeNull();
    fireEvent.keyDown(screen.getByRole('combobox'), { key: 'Enter' });
    const option = await screen.findByRole('option', { name: /Форматировать массив/ });
    fireEvent.keyDown(option, { key: 'Enter' });
    expect(change).toHaveBeenCalledWith('list', 'mode', 'json_format');
  } finally {
    Element.prototype.scrollIntoView = scroll;
  }
});

it('читает настройки проекта, передаёт конечный перенос строки и позволяет убрать сортировку', () => {
  const change = renderRow({
    id: 'list', variable: 'users', mode: 'json_format', value: '{item.name}', lookupField: 'age',
  });
  const template = screen.getByLabelText('Шаблон одного элемента');
  const sort = screen.getByLabelText(/Числовое поле для сортировки/);
  expect(screen.getByText(/заменит массив в этой же переменной/)).toBeTruthy();
  expect(template).toHaveProperty('value', '{item.name}');
  expect(sort).toHaveProperty('value', 'age');
  const value = '👤 {item.name} — возраст {item.age}\n';
  fireEvent.change(template, { target: { value } });
  expect(change).toHaveBeenCalledWith('list', 'value', value);
  fireEvent.change(sort, { target: { value: '' } });
  expect(change).toHaveBeenCalledWith('list', 'lookupField', '');
});

/** Согласуем видимый флаг с умолчанием схемы генератора. */
it('показывает сохранение в базу по умолчанию и поясняет пустую строку', () => {
  const change = renderRow({ id: 'key', mode: 'text', variable: 'city', value: '' });
  const box = screen.getByRole('checkbox', { name: 'В базу' });
  expect(box).toHaveProperty('checked', true);
  expect(screen.getByText(/Пустое значение сохранит ключ/)).toBeTruthy();
  fireEvent.click(box);
  expect(change).toHaveBeenCalledWith('key', 'persistToDb', false);
});
