/** @fileoverview Проверка доступа к полям пути и точной передачи введённых значений. */
import { fireEvent, render, screen, within } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { HttpRequestPathFields } from './http-request-path-fields';

it('показывает параметры пути и их собственные описания, принимает значения без изменения', () => {
  const onChange = vi.fn();
  const { rerender } = render(<HttpRequestPathFields rows={[{ name: 'token', value: '' }, { name: 'item', value: '{product.id}' }]}
    parameters={[
      { in: 'path', name: 'token', type: 'string', required: true, title: 'Ключ доступа', description: 'Ключ сервиса.' },
      { in: 'query', name: 'token', type: 'string', required: false, description: 'Фильтр запроса.' },
    ]} onChange={onChange} />);
  const section = within(screen.getByRole('region', { name: 'Параметры пути' }));
  const key = section.getByRole('textbox', { name: 'token' });
  expect(key).toBeRequired();
  expect(key).toHaveAttribute('placeholder', '{token}');
  expect(key).toHaveAccessibleDescription('Ключ доступа Ключ сервиса.');
  expect(section.queryByText('Фильтр запроса.')).toBeNull();
  expect(section.getByRole('textbox', { name: 'item' })).toHaveValue('{product.id}');
  fireEvent.change(key, { target: { value: 'test:literal' } });
  expect(onChange).toHaveBeenLastCalledWith('token', 'test:literal');
  rerender(<HttpRequestPathFields rows={[{ name: 'token', value: 'test:literal' }]} onChange={onChange} />);
  expect(section.getByRole('textbox', { name: 'token' })).toHaveValue('test:literal');
  rerender(<HttpRequestPathFields rows={[]} onChange={onChange} />);
  expect(screen.queryByRole('region', { name: 'Параметры пути' })).toBeNull();
});

it('показывает описание переменной сервера и предпочитает описание пути конкретной операции', () => {
  const rows = [{ name: 'token', value: '' }];
  const serverPathParameters = [{ name: 'token', description: 'Bot Token' }];
  const { rerender } = render(<HttpRequestPathFields rows={rows} serverPathParameters={serverPathParameters} onChange={vi.fn()} />);
  const token = screen.getByRole('textbox', { name: 'token' });
  expect(token).toHaveAccessibleDescription('Bot Token');
  rerender(<HttpRequestPathFields rows={rows} serverPathParameters={serverPathParameters} onChange={vi.fn()}
    parameters={[{ name: 'token', in: 'path', type: 'string', required: true, description: 'Токен для этой операции' }]} />);
  expect(token).toHaveAccessibleDescription('Токен для этой операции');
});
