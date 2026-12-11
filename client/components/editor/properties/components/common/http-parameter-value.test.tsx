/** @fileoverview Проверка типизированного ввода HTTP-параметров и сохранения старых значений. */
import { fireEvent, render, screen, within } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { HttpParameterValue } from './http-parameter-value';

/** Общая конфигурация поля для проверки сохранения и пропуска. */
function props() {
  return { id: 'value-input', name: 'filter', value: '', onChange: vi.fn(), onOmit: vi.fn() };
}

/**
 * Выбирает видимый пункт, как при заполнении пользователем выпадающего списка.
 * @param label - Видимое название пункта.
 */
function select(label: string) {
  const control = screen.getByRole('combobox', { name: 'Значение filter' });
  const option = within(control).getByRole<HTMLOptionElement>('option', { name: label });
  fireEvent.change(control, { target: { value: option.value } });
}

it('различает false, nullable, пропуск, явно сохранённую пустую пару и обязательность', () => {
  const p = props();
  const { rerender } = render(<HttpParameterValue {...p} type="boolean | null" />);
  expect(screen.getByRole('combobox')).toHaveDisplayValue('Не передавать');
  expect(screen.queryByRole('option', { name: 'Выберите значение' })).toBeNull();
  expect(p.onChange).not.toHaveBeenCalled();
  select('Да');
  select('Нет');
  select('null');
  expect(p.onChange.mock.calls).toEqual([['true'], ['false'], ['null']]);
  rerender(<HttpParameterValue {...p} type="boolean" storedEmpty />);
  expect(screen.getByRole('option', { name: 'Пустая строка' })).toBeVisible();
  select('Не передавать');
  expect(p.onOmit).toHaveBeenCalledOnce();
  expect(p.onChange).toHaveBeenCalledTimes(3);
  rerender(<HttpParameterValue {...p} type="boolean" required />);
  expect(screen.getByRole('combobox')).toBeRequired();
  expect(screen.queryByRole('option', { name: 'Не передавать' })).toBeNull();
});

it('отличает значения enum от служебных действий и оставляет историческое значение редактируемым', () => {
  const p = props();
  const enumValues = ['omit', 'choice:0', 0, ''];
  const { rerender } = render(<HttpParameterValue {...p} enumValues={enumValues} value="прежнее" />);
  expect(screen.getByRole('textbox')).toHaveValue('прежнее');
  fireEvent.click(screen.getByRole('button', { name: 'Вернуться к вводу по типу для filter' }));
  expect(p.onChange).not.toHaveBeenCalled();
  select('omit');
  select('choice:0');
  select('0');
  select('Пустая строка');
  expect(p.onChange.mock.calls).toEqual([['omit'], ['choice:0'], ['0'], ['']]);
  expect(p.onOmit).not.toHaveBeenCalled();
  rerender(<HttpParameterValue {...p} enumValues={enumValues} value="omit" />);
  fireEvent.click(screen.getByRole('button', { name: 'Ввести переменную для filter' }));
  const input = screen.getByRole('textbox');
  expect(input).toHaveValue('omit');
  expect(input).toHaveFocus();
  fireEvent.change(input, { target: { value: '{profile.mode}' } });
  expect(p.onChange).toHaveBeenLastCalledWith('{profile.mode}');
});

it('поддерживает точную числовую строку, ввод переменной и произвольный тип', () => {
  const p = props();
  const { rerender } = render(<HttpParameterValue {...p} type="integer" value="0" />);
  const number = screen.getByRole('spinbutton');
  expect(number).toHaveAttribute('step', '1');
  fireEvent.change(number, { target: { value: '9007199254740993000' } });
  expect(p.onChange).toHaveBeenLastCalledWith('9007199254740993000');
  for (const fraction of ['1.5', '1000000000000000000.1', '120e-2']) {
    rerender(<HttpParameterValue {...p} type="integer" value={fraction} />);
    expect(screen.getByRole('spinbutton')).toBeInvalid();
    expect(screen.getByRole('status')).toHaveTextContent('Введите целое число.');
  }
  rerender(<HttpParameterValue {...p} type="integer" value="1.20e1" />);
  expect(screen.queryByRole('status')).toBeNull();
  rerender(<HttpParameterValue {...p} type="number" value="2.5" />);
  expect(screen.getByRole('spinbutton')).toHaveAttribute('step', 'any');
  expect(screen.queryByRole('status')).toBeNull();
  rerender(<HttpParameterValue {...p} type="number" value="{номер}" />);
  expect(screen.getByRole('textbox')).toHaveValue('{номер}');
  fireEvent.click(screen.getByRole('button', { name: 'Вернуться к вводу по типу для filter' }));
  expect(screen.getByRole('spinbutton')).toHaveAccessibleDescription('Введите число, чтобы заменить сохранённое значение.');
  fireEvent.click(screen.getByRole('button', { name: 'Ввести переменную для filter' }));
  expect(screen.getByRole('textbox')).toHaveValue('{номер}');
  rerender(<HttpParameterValue {...p} type="json" value="любой текст" />);
  expect(screen.getByRole('textbox')).toHaveValue('любой текст');
  expect(screen.queryByRole('status')).toBeNull();
});

it('проверяет JSON и верхний тип, оставляя переменные и черновые строки без изменений', () => {
  const p = props();
  const { rerender } = render(<HttpParameterValue {...p} type="array" value="{}" />);
  expect(screen.getByRole('textbox')).toHaveAttribute('aria-invalid', 'true');
  expect(screen.getByRole('status')).toHaveTextContent('Ожидается массив JSON');
  rerender(<HttpParameterValue {...p} type="object" value="{" />);
  expect(screen.getByRole('status')).toHaveTextContent('Проверьте синтаксис JSON.');
  expect(screen.getByRole('textbox')).toHaveValue('{');
  for (const text of ['{"value": {data.count}}', '{"value":"текст {var}"}', '{data.payload}', '{}', 'null']) {
    rerender(<HttpParameterValue {...p} type="object | null" value={text} />);
    expect(screen.queryByRole('status')).toBeNull();
    expect(screen.getByRole('textbox')).toHaveValue(text);
  }
  expect(p.onChange).not.toHaveBeenCalled();
});
