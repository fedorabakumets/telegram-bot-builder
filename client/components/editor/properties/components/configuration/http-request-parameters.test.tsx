/** @fileoverview Проверка документации, обязательности и сохранения редактируемых значений HTTP-параметров. */
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import type { OperationParameter } from '@shared/api-collections/types';
import { nodeSchema } from '@shared/schema/tables/node-schema';
import { HttpParameterNote } from '../common/http-parameter-note';
import { HttpRequestParameters } from './http-request-parameters';
import { openParameterPicker } from './http-parameter-picker.test-helpers';

/** Нода старого проекта содержит только сохранённые пользователем значения. */
const data = nodeSchema.parse({ id: 'existing', type: 'http_request', position: { x: 0, y: 0 }, data: {
  httpCollectionOperation: { collectionTitle: 'Станция', method: 'GET', path: '/stations/{id}' },
  httpRequestQueryParams: JSON.stringify([{ key: 'text', value: 'Свой текст' }]),
  httpRequestHeaders: JSON.stringify({ 'x-mode': 'ручной' }),
} }).data;

/** Два расположения, отдельные обязательность и документация в каждом. */
const hints: OperationParameter[] = [
  { in: 'query', name: 'text', type: 'string', required: true, description: 'Введите текст <b>сообщения</b>.' },
  { in: 'query', name: 'lang', type: 'string', required: false, title: 'Язык', description: 'Язык <b>сообщения</b>.' },
  { in: 'header', name: 'X-Mode', type: 'string', required: false, description: 'Режим обработки.' },
  { in: 'path', name: 'id', type: 'integer', required: true, description: 'Номер станции.' },
  { in: 'query', name: '{expression}', type: 'string', required: false },
  { in: 'header', name: 'X Bad', type: 'string', required: false },
  { in: 'header', name: 'X-Region', type: 'string', required: false, title: 'Регион обслуживания' },
];

afterEach(cleanup);

it('показывает документацию query до выбора, сохраняя существующие значения при загрузке схемы', async () => {
  const onUpdate = vi.fn();
  const props = { data, location: 'query' as const, onUpdate };
  const view = render(<HttpRequestParameters {...props} />);
  const input = screen.getByRole('textbox', { name: 'Значение text' });
  input.focus();
  expect(input).not.toBeRequired();
  view.rerender(<HttpRequestParameters {...props} parameterHints={hints} />);
  expect(input).toHaveFocus();
  expect(input).toHaveValue('Свой текст');
  expect(input).toBeRequired();
  expect(input).toHaveAccessibleDescription('Введите текст <b>сообщения</b>.');
  expect(screen.getByText('Введите текст <b>сообщения</b>.')).toBeVisible();
  expect(screen.getByTitle('Обязательный параметр')).toHaveTextContent('*');
  expect(view.container.querySelector('b')).toBeNull();
  expect(onUpdate).not.toHaveBeenCalled();
  const choices = await openParameterPicker('query');
  expect(choices.queryByRole('option', { name: '{expression}' })).toBeNull();
  const option = choices.getByRole('option', { name: 'lang' });
  expect(option).toHaveAccessibleDescription('Язык <b>сообщения</b>.');
  expect(within(option).getByText('Язык <b>сообщения</b>.')).toBeVisible();
  expect(option.querySelector('b')).toBeNull();
  expect(onUpdate).not.toHaveBeenCalled();
  fireEvent.click(option);
  const updated = onUpdate.mock.lastCall![0];
  expect(JSON.parse(updated.httpRequestQueryParams)).toEqual([{ key: 'text', value: 'Свой текст' }, { key: 'lang', value: '' }]);
  view.rerender(<HttpRequestParameters {...props} data={{ ...data, ...updated }} parameterHints={hints} />);
  const optional = screen.getByRole('textbox', { name: 'Значение lang' });
  expect(optional).toHaveAccessibleDescription('Язык Язык <b>сообщения</b>.');
  expect(optional).not.toBeRequired();
  expect(screen.queryByText('Режим обработки.')).toBeNull();
});

it('выбирает заголовок с клавиатуры по названию из схемы и учитывает правила регистра секций', async () => {
  const onUpdate = vi.fn();
  const view = render(<HttpRequestParameters data={data} location="header" parameterHints={hints} onUpdate={onUpdate} />);
  const value = screen.getByRole('textbox', { name: 'Значение x-mode' });
  expect(value).toHaveAccessibleDescription('Режим обработки.');
  expect(value).not.toBeRequired();
  const headers = await openParameterPicker('header');
  expect(headers.queryByRole('option', { name: 'X-Mode' })).toBeNull();
  expect(headers.queryByRole('option', { name: 'X Bad' })).toBeNull();
  const region = headers.getByRole('option', { name: 'X-Region' });
  expect(region).toHaveAccessibleDescription('Регион обслуживания');
  expect(within(region).getByText('Регион обслуживания')).toBeVisible();
  fireEvent.keyDown(region, { key: 'Enter' });
  expect(JSON.parse(onUpdate.mock.lastCall![0].httpRequestHeaders)).toEqual({ 'x-mode': 'ручной', 'X-Region': '' });
  view.rerender(<HttpRequestParameters location="query" parameterHints={hints} onUpdate={onUpdate}
    data={{ ...data, httpRequestQueryParams: '[{"key":"TEXT","value":"1"}]' }} />);
  expect(screen.getByRole('textbox', { name: 'Значение TEXT' })).not.toBeRequired();
  const missingRequired = screen.getByRole('textbox', { name: 'Значение text' });
  expect(missingRequired).toBeRequired();
  expect(missingRequired).toHaveValue('');
  const query = await openParameterPicker('query');
  expect(query.queryByRole('option', { name: 'text' })).toBeNull();
  const lang = query.getByRole('option', { name: 'lang' });
  fireEvent.keyDown(lang, { key: 'Escape' });
  fireEvent.change(missingRequired, { target: { value: 'Восстановленное поле' } });
  expect(JSON.parse(onUpdate.mock.lastCall![0].httpRequestQueryParams)).toEqual([
    { key: 'TEXT', value: '1' }, { key: 'text', value: 'Восстановленное поле' },
  ]);
});

it('показывает под URL имя, обязательность и собственное пояснение параметра пути', () => {
  render(<HttpParameterNote parameter={hints[3]} showName />);
  expect(screen.getByText('id')).toBeVisible();
  expect(screen.getByText('Обязательно')).toBeVisible();
  expect(screen.getByText('Номер станции.')).toBeVisible();
});
