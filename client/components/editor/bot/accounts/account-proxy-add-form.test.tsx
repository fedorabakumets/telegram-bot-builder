/** @fileoverview Проверка сохранения нового прокси и отмены ввода. */
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { AccountProxyAddForm } from './account-proxy-add-form';

afterEach(cleanup);

/**
 * Вводит значение поля по подписи.
 * @param label - Подпись элемента.
 * @param value - Вводимый текст.
 */
function fill(label: string, value: string) {
  fireEvent.change(screen.getByLabelText(label), { target: { value } });
}

it('передаёт HTTP с числовым портом и очищает пароль после сохранения', async () => {
  const save = vi.fn().mockResolvedValue(undefined);
  render(<AccountProxyAddForm onSave={save} onCancel={vi.fn()} />);
  fill('Протокол прокси', 'http');
  fill('Сервер прокси', ' proxy.example.org ');
  fill('Порт прокси', '8080');
  fill('Логин прокси', 'tester');
  fill('Пароль прокси', ' test value ');
  fireEvent.click(screen.getByText('Сохранить'));
  expect(save).toHaveBeenCalledWith({
    type: 'http', host: 'proxy.example.org', port: 8080, username: 'tester', password: ' test value ',
  });
  await waitFor(() => expect(screen.getByLabelText('Пароль прокси')).toHaveValue(''));
});

it('оставляет введённый адрес после ошибки и позволяет повторить сохранение', async () => {
  const save = vi.fn().mockRejectedValueOnce(new Error('Прокси уже добавлен')).mockResolvedValue(undefined);
  render(<AccountProxyAddForm onSave={save} onCancel={vi.fn()} />);
  fill('Сервер прокси', 'proxy.example.org');
  fill('Порт прокси', '1080');
  fireEvent.click(screen.getByText('Сохранить'));
  expect(await screen.findByRole('alert')).toHaveTextContent('Прокси уже добавлен');
  expect(screen.getByLabelText('Сервер прокси')).toHaveValue('proxy.example.org');
  fill('Порт прокси', '1081');
  fireEvent.click(screen.getByText('Сохранить'));
  expect(save).toHaveBeenLastCalledWith({ type: 'socks5', host: 'proxy.example.org', port: 1081 });
  await waitFor(() => expect(screen.getByText('Сохранить')).toBeEnabled());
  expect(screen.queryByRole('alert')).toBeNull();
});

it('не отправляет недопустимый порт и отменяет без сохранения', () => {
  const save = vi.fn(), cancel = vi.fn();
  render(<AccountProxyAddForm onSave={save} onCancel={cancel} />);
  fill('Сервер прокси', 'proxy.example.org');
  fill('Порт прокси', '65536');
  fireEvent.click(screen.getByText('Сохранить'));
  fireEvent.click(screen.getByText('Отмена'));
  expect(cancel).toHaveBeenCalledOnce();
  expect(save).not.toHaveBeenCalled();
});
