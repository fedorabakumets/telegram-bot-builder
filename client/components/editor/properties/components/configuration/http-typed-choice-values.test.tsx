/** @fileoverview Проверка выбора логических значений и перечислений OpenAPI на форме HTTP-ноды. */
import { cleanup, fireEvent, screen, within } from '@testing-library/react';
import { afterEach, expect, it } from 'vitest';
import { openParameterPicker } from './http-parameter-picker.test-helpers';
import { enterParameter, renderTypedForm } from './http-typed-values.test-fixture';

afterEach(cleanup);

/**
 * Выбирает видимый пользователю вариант значения в нативном списке.
 * @param name - Техническое имя параметра.
 * @param label - Видимая подпись варианта.
 */
function choose(name: string, label: string) {
  const control = screen.getByRole('combobox', { name: 'Значение ' + name });
  const option = within(control).getByRole<HTMLOptionElement>('option', { name: label });
  fireEvent.change(control, { target: { value: option.value } });
}

it.each([
  ['query', { type: 'boolean' }, 'Нет', 'false', 'Да', 'true'],
  ['header', { type: 'boolean' }, 'Нет', 'false', 'Да', 'true'],
  ['query', { type: 'string', enum: ['compact', 'full'] }, 'compact', 'compact', 'full', 'full'],
] as const)('позволяет пропустить и снова включить закреплённое поле %s', (location, schema, first, savedFirst, next, savedNext) => {
  const form = renderTypedForm({ silent: schema }, { manual: 'старое' }, location);
  expect(form.values()).toEqual({ manual: 'старое' });
  expect(screen.getByRole('combobox', { name: 'Значение silent' })).toHaveDisplayValue('Не передавать');
  choose('silent', first);
  expect(form.values()).toEqual({ manual: 'старое', silent: savedFirst });
  form.reopen();
  expect(screen.getByRole('combobox', { name: 'Значение silent' })).toHaveDisplayValue(first);
  choose('silent', next);
  expect(form.values()).toEqual({ manual: 'старое', silent: savedNext });
  choose('silent', 'Не передавать');
  expect(form.values()).toEqual({ manual: 'старое' });
  enterParameter('manual', 'новое');
  form.reopen();
  expect(form.values()).toEqual({ manual: 'новое' });
  expect(screen.getByRole('combobox', { name: 'Значение silent' })).toHaveDisplayValue('Не передавать');
  choose('silent', first);
  expect(form.values()).toEqual({ manual: 'новое', silent: savedFirst });
});

it('удаляет ранее явно сохранённое пустое логическое значение только после выбора пропуска', () => {
  const form = renderTypedForm({ silent: { type: 'boolean' } }, { silent: '', note: '1' });
  enterParameter('note', '2');
  expect(form.values()).toEqual({ silent: '', note: '2' });
  choose('silent', 'Не передавать');
  enterParameter('note', '3');
  form.reopen();
  expect(form.values()).toEqual({ note: '3' });
  expect(screen.getByRole('combobox', { name: 'Значение silent' })).toHaveDisplayValue('Не передавать');
});

it.each([
  ['silent', { type: 'boolean' }, 'Нет', 'false', 'query'],
  ['nullable', { type: ['boolean', 'null'] }, 'null', 'null', 'header'],
  ['level', { type: 'integer', enum: [0, 2] }, '0', '0', 'header'],
  ['filter', { type: 'string', enum: ['', 'active'] }, 'Пустая строка', '', 'query'],
] as const)(
  'сохраняет видимость выбранного в каталоге %s и удаляет строку только по крестику', async (name, schema, label, expected, location) => {
    const form = renderTypedForm({ [name]: schema }, { manual: '1' }, location, 'optional');
    const picker = await openParameterPicker(location);
    fireEvent.click(picker.getByRole('option', { name }));
    enterParameter('manual', '2');
    expect(form.values()).toEqual({ manual: '2' });
    expect(form.omitted()).toMatchObject([{ in: location, name }]);
    form.reopen();
    expect(screen.getByRole('combobox', { name: 'Значение ' + name })).toHaveDisplayValue('Не передавать');
    choose(name, label);
    expect(form.values()).toEqual({ manual: '2', [name]: expected });
    expect(form.omitted()).toEqual([]);
    choose(name, 'Не передавать');
    expect(screen.getByRole('combobox', { name: 'Значение ' + name })).toHaveDisplayValue('Не передавать');
    enterParameter('manual', '3');
    expect(form.values()).toEqual({ manual: '3' });
    form.reopen();
    expect(screen.getByRole('combobox', { name: 'Значение ' + name })).toHaveDisplayValue('Не передавать');
    choose(name, label);
    expect(form.values()).toEqual({ manual: '3', [name]: expected });
    choose(name, 'Не передавать');
    fireEvent.click(screen.getByRole('button', { name: 'Удалить ' + name }));
    form.reopen();
    expect(screen.queryByRole('combobox', { name: 'Значение ' + name })).toBeNull();
    expect(form.omitted()).toEqual([]);
    expect((await openParameterPicker(location)).getByRole('option', { name })).toBeVisible();
    expect(form.values()).toEqual({ manual: '3' });
  });

it('позволяет выбрать буквальный enum или переменную и сохраняет исходную строку при открытии', () => {
  const form = renderTypedForm({ parse_mode: { type: 'string', enum: ['HTML', 'MarkdownV2'] } }, { parse_mode: 'MarkdownOld' });
  expect(screen.getByRole('textbox', { name: 'Значение parse_mode' })).toHaveValue('MarkdownOld');
  expect(form.values()).toEqual({ parse_mode: 'MarkdownOld' });
  fireEvent.click(screen.getByRole('button', { name: 'Вернуться к вводу по типу для parse_mode' }));
  expect(form.values()).toEqual({ parse_mode: 'MarkdownOld' });
  choose('parse_mode', 'HTML');
  expect(form.values()).toEqual({ parse_mode: 'HTML' });
  fireEvent.click(screen.getByRole('button', { name: 'Ввести переменную для parse_mode' }));
  enterParameter('parse_mode', '{format}');
  form.reopen();
  expect(screen.getByRole('textbox', { name: 'Значение parse_mode' })).toHaveValue('{format}');
  expect(form.values()).toEqual({ parse_mode: '{format}' });
});

it('у обязательного параметра предлагает значения из перечисления и ввод переменной', () => {
  const form = renderTypedForm({ mode: { type: 'string', enum: ['HTML', 'MarkdownV2'] } }, {}, 'header', 'required');
  const mode = screen.getByRole('combobox', { name: 'Значение mode' });
  expect(mode).toBeRequired();
  expect(within(mode).queryByRole('option', { name: 'Не передавать' })).toBeNull();
  choose('mode', 'MarkdownV2');
  expect(form.values()).toEqual({ mode: 'MarkdownV2' });
  fireEvent.click(screen.getByRole('button', { name: 'Ввести переменную для mode' }));
  expect(form.values()).toEqual({ mode: 'MarkdownV2' });
  enterParameter('mode', '{format}');
  expect(form.values()).toEqual({ mode: '{format}' });
});
