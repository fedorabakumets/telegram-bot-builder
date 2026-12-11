/** @fileoverview Проверка чисел, структур JSON, переменных и ручного ввода в параметрах HTTP-ноды. */
import { cleanup, fireEvent, screen } from '@testing-library/react';
import { afterEach, expect, it } from 'vitest';
import { enterParameter, renderTypedForm } from './http-typed-values.test-fixture';

afterEach(cleanup);

it.each([['integer', '1', '0'], ['number', 'any', '-2.75']])(
  'принимает значение %s и сохраняет его как строку без преобразования нулей', (type, step, value) => {
    const form = renderTypedForm({ count: { type } });
    const input = screen.getByRole('spinbutton', { name: 'Значение count' });
    expect(input).toHaveAttribute('step', step);
    enterParameter('count', value);
    expect(form.values()).toEqual({ count: value });
    form.reopen();
    expect(screen.getByRole('spinbutton', { name: 'Значение count' })).toHaveValue(Number(value));
    fireEvent.click(screen.getByRole('button', { name: 'Ввести переменную для count' }));
    enterParameter('count', '{limit}');
    form.reopen();
    expect(screen.getByRole('textbox', { name: 'Значение count' })).toHaveValue('{limit}');
    expect(form.values()).toEqual({ count: '{limit}' });
  });

it('показывает ошибку дробного integer и снимает её после ввода целого', () => {
  const form = renderTypedForm({ count: { type: 'integer' } });
  const input = screen.getByRole('spinbutton', { name: 'Значение count' });
  enterParameter('count', '1.5');
  expect(input).toHaveAttribute('aria-invalid', 'true');
  expect(screen.getByRole('status')).toHaveTextContent('Введите целое число');
  enterParameter('count', '2');
  expect(input).not.toHaveAttribute('aria-invalid', 'true');
  expect(form.values()).toEqual({ count: '2' });
});

it.each([
  ['array', '[0, "значение"]', '{"x":1}'],
  ['object', '{"status": false}', '[0]'],
])('подсвечивает ошибки значения %s и принимает соответствующий JSON или переменную', (type, valid, wrongShape) => {
  const form = renderTypedForm({ payload: { type } });
  const input = screen.getByRole('textbox', { name: 'Значение payload' });
  expect(input.tagName).toBe('TEXTAREA');
  for (const invalid of ['[', wrongShape]) {
    enterParameter('payload', invalid);
    expect(input).toHaveAttribute('aria-invalid', 'true');
    expect(screen.getByRole('status')).toBeVisible();
    expect(input).toHaveValue(invalid);
  }
  enterParameter('payload', valid);
  expect(input).not.toHaveAttribute('aria-invalid', 'true');
  expect(form.values()).toEqual({ payload: valid });
  form.reopen();
  expect(screen.getByRole('textbox', { name: 'Значение payload' })).toHaveValue(valid);
  enterParameter('payload', '{payload_variable}');
  expect(screen.getByRole('textbox', { name: 'Значение payload' })).not.toHaveAttribute('aria-invalid', 'true');
  expect(form.values()).toEqual({ payload: '{payload_variable}' });
});

it('показывает исходные несовместимые значения без перезаписи при изменении соседа', () => {
  const initial = { flag: 'наследуемое', n: '{page}', limit: 'старый формат', title: 'Отчёт {day}' };
  const form = renderTypedForm({ flag: { type: 'boolean' }, n: { type: 'number' }, limit: { type: 'integer' },
    title: { type: 'string' } }, initial);
  for (const [name, value] of Object.entries(initial)) {
    expect(screen.getByRole('textbox', { name: 'Значение ' + name })).toHaveValue(value);
  }
  enterParameter('title', 'Итог {day}');
  form.reopen();
  expect(form.values()).toEqual({ ...initial, title: 'Итог {day}' });
});

it('принимает произвольное имя и текст в ручном запросе без схемы', () => {
  const form = renderTypedForm({});
  fireEvent.click(screen.getByRole('button', { name: 'Добавить параметр' }));
  fireEvent.change(screen.getByRole('textbox', { name: 'Имя параметра' }), { target: { value: 'filters' } });
  enterParameter('filters', 'false, 0, {city}');
  form.reopen();
  expect(screen.getByRole('textbox', { name: 'Значение filters' })).toHaveValue('false, 0, {city}');
  expect(form.values()).toEqual({ filters: 'false, 0, {city}' });
});
