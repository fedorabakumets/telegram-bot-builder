/** @fileoverview Проверка списка прокси внутри карточки аккаунта на вымышленных данных. */
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { AccountConnectionFields } from './account-connection-fields';

const request = vi.hoisted(() => vi.fn());
vi.mock('@/queryClient', () => ({ apiRequest: request }));
vi.mock('./account-proxy-country', () => ({ AccountProxyCountry: () => null }));
const current = { type: 'socks5', id: 'a', host: 'a.example.org', port: 1080, hasPassword: true, active: true } as const;
const backup = { ...current, id: 'b', host: 'b.example.org', active: false };
afterEach(() => { cleanup(); request.mockReset(); });

/** Смена прокси должна закрывать ранее раскрытые данные даже при совпадении адресов. */
it('получает список по запросу и при выборе скрывает пароль предыдущего сервера', async () => {
  const refresh = vi.fn();
  render(<AccountConnectionFields url="/account" proxy={current} onProxySelected={refresh} />);
  expect(request).not.toHaveBeenCalled();
  request.mockResolvedValueOnce({ value: 'образец' })
    .mockResolvedValueOnce({ proxies: [current, backup] })
    .mockResolvedValueOnce({ proxies: [{ ...current, active: false }, { ...backup, active: true }] });
  fireEvent.click(screen.getByLabelText('Показать Пароль прокси'));
  await screen.findByText('образец');
  fireEvent.click(screen.getByRole('button', { name: /Сохранённые прокси/ }));
  fireEvent.click(await screen.findByRole('button', { name: /Выбрать/ }));
  await waitFor(() => expect(refresh).toHaveBeenCalledTimes(1));
  expect(request.mock.calls[2].slice(0, 2)).toEqual(['POST', '/account/proxies/b/select']);
  expect(screen.queryByText('образец')).toBeNull();
  expect(screen.getByText('Выбран')).toBeInTheDocument();
});

/** Запасной сервер можно удалить только после подтверждения. */
it('защищает активный сервер и запрашивает подтверждение для запасного', async () => {
  request.mockResolvedValueOnce({ proxies: [current, backup] }).mockResolvedValueOnce({ proxies: [current] });
  render(<AccountConnectionFields url="/account" proxy={current} />);
  fireEvent.click(screen.getByRole('button', { name: /Сохранённые прокси/ }));
  fireEvent.click(await screen.findByLabelText(/Удалить прокси b\.example/));
  expect(screen.queryByLabelText(/Удалить прокси a\.example/)).toBeNull();
  expect(request).toHaveBeenCalledTimes(1);
  fireEvent.click(screen.getByRole('button', { name: 'Удалить' }));
  await waitFor(() => expect(screen.queryByText(/b\.example/)).toBeNull());
  expect(request.mock.calls[1].slice(0, 2)).toEqual(['DELETE', '/account/proxies/b']);
});
