/** @fileoverview Проверка полей первоначального показа, их порядка и фактического содержимого запроса. */
import { fireEvent, cleanup, render, screen } from '@testing-library/react';
import { useState } from 'react';
import { afterEach, expect, it, vi } from 'vitest';
import type { OperationParameter } from '@shared/api-collections/types';
import { nodeSchema, type Node } from '@shared/schema/tables/node-schema';
import { HttpRequestParameters } from './http-request-parameters';
import { openParameterPicker } from './http-parameter-picker.test-helpers';

/** Нода старого проекта содержит только обязательную строку text. */
const node = nodeSchema.parse({ id: 'legacy', type: 'http_request', position: { x: 0, y: 0 }, data: {
  httpCollectionOperation: { collectionTitle: 'Telegram', method: 'POST', path: '/sendMessage' },
  httpRequestQueryParams: '[{"key":"text","value":""}]',
} });
/** В этом примере владелец коллекции включил первоначальный показ chat_id. */
const fields: OperationParameter[] = [
  { name: 'chat_id', in: 'query', type: 'integer', required: false, title: 'Получатель', description: 'Идентификатор чата.', showInitially: true },
  { name: 'text', in: 'query', type: 'string', required: true },
  { name: 'parse_mode', in: 'query', type: 'string', required: false },
];

/** Форма, применяющая тот же цикл обновления данных, что и панель свойств. */
function Fixture({ hints, onUpdate }: {
  /** Текущая версия документации коллекции. */ hints: OperationParameter[];
  /** Проверяет фактические данные запроса после ввода. */ onUpdate: (patch: Partial<Node['data']>) => void;
}) {
  const [data, setData] = useState(node.data);
  return <HttpRequestParameters location="query" data={data} parameterHints={hints}
    onUpdate={patch => { setData(previous => ({ ...previous, ...patch })); onUpdate(patch); }} />;
}

afterEach(cleanup);

it('показывает заданные поля в порядке схемы, сохраняя значение только после ввода', async () => {
  const onUpdate = vi.fn();
  const view = render(<Fixture hints={[]} onUpdate={onUpdate} />);
  const text = screen.getByRole('textbox', { name: 'Значение text' });
  text.focus();
  view.rerender(<Fixture hints={fields} onUpdate={onUpdate} />);
  expect(text).toHaveFocus();
  expect(screen.getAllByRole('textbox', { name: 'Имя параметра' }).map(el => el.getAttribute('value'))).toEqual(['chat_id', 'text']);
  const recipient = screen.getByRole('spinbutton', { name: 'Значение chat_id' });
  expect(screen.getByText('Получатель')).toBeVisible();
  expect(recipient).toHaveAccessibleDescription('Получатель Идентификатор чата.');
  expect(recipient).not.toBeRequired();
  expect(text).toBeRequired();
  const choices = await openParameterPicker('query');
  const parseMode = choices.getByRole('option', { name: 'parse_mode' });
  expect(choices.getAllByRole('option')).toEqual([parseMode]);
  fireEvent.keyDown(parseMode, { key: 'Escape' });
  expect(onUpdate).not.toHaveBeenCalled();
  fireEvent.change(text, { target: { value: 'Привет' } });
  expect(JSON.parse(onUpdate.mock.lastCall![0].httpRequestQueryParams)).toEqual([{ key: 'text', value: 'Привет' }]);
  recipient.focus();
  fireEvent.change(recipient, { target: { value: '42' } });
  expect(recipient).toHaveFocus();
  expect(JSON.parse(onUpdate.mock.lastCall![0].httpRequestQueryParams)).toContainEqual({ key: 'chat_id', value: '42' });
  view.rerender(<Fixture hints={fields.map(({ showInitially, ...field }) => field)} onUpdate={onUpdate} />);
  expect(recipient).toHaveFocus();
  expect(recipient).toHaveValue(42);
  view.rerender(<Fixture hints={fields} onUpdate={onUpdate} />);
  fireEvent.change(recipient, { target: { value: '' } });
  expect(recipient).toHaveFocus();
  expect(JSON.parse(onUpdate.mock.lastCall![0].httpRequestQueryParams)).toEqual([{ key: 'text', value: 'Привет' }]);
  expect(screen.queryByRole('button', { name: 'Удалить chat_id' })).toBeNull();
});

it('оставляет сохранённые пустые заголовки при редактировании соседей и убирает очищенный начальный заголовок', () => {
  const onUpdate = vi.fn();
  const hints: OperationParameter[] = [
    { name: 'X-Required', in: 'header', type: 'string', required: true },
    { name: 'X-Region', in: 'header', type: 'string', required: false, showInitially: true },
  ];
  const data = { ...node.data, httpRequestHeaders: '{"x-region":"","manual":""}' };
  const view = render(<HttpRequestParameters data={data} location="header" parameterHints={hints} onUpdate={onUpdate} />);
  expect(screen.getAllByRole('textbox', { name: 'Значение x-region' })).toHaveLength(1);
  fireEvent.change(screen.getByRole('textbox', { name: 'Значение manual' }), { target: { value: 'новое' } });
  expect(JSON.parse(onUpdate.mock.lastCall![0].httpRequestHeaders)).toEqual({ 'x-region': '', manual: 'новое' });
  fireEvent.click(screen.getByRole('button', { name: 'Очистить x-region' }));
  expect(JSON.parse(onUpdate.mock.lastCall![0].httpRequestHeaders)).toEqual({ manual: '' });
  view.rerender(<HttpRequestParameters data={{ ...data, httpRequestHeaders: '{"x-region":"eu","manual":""}' }}
    location="header" parameterHints={hints} onUpdate={onUpdate} />);
  fireEvent.click(screen.getByRole('button', { name: 'Очистить x-region' }));
  expect(JSON.parse(onUpdate.mock.lastCall![0].httpRequestHeaders)).toEqual({ manual: '' });
  expect(screen.getByRole('textbox', { name: 'Значение X-Required' })).toBeRequired();
});
