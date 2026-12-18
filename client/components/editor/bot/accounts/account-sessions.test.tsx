/** @fileoverview Проверка ручной загрузки сеансов, пустых IP и изоляции карточек. */
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { AccountSessions } from './account-sessions';

const request = vi.hoisted(() => vi.fn());
vi.mock('@/queryClient', () => ({ apiRequest: request }));
afterEach(() => { cleanup(); request.mockReset(); vi.restoreAllMocks(); });
const current = { id: null, current: true, device: 'PC 64bit', app: 'Приложение', platform: 'Windows', country: 'Estonia',
  region: '', ip: null, createdAt: null, lastActiveAt: '2026-12-13T00:00:00Z' };
const result = { state: 'active', sessions: [current, { ...current, id: 'a'.repeat(64), current: false, device: 'Телефон', country: 'France' }],
  total: 2, checkedAt: '2026-12-13T00:00:00Z', source: 'telegram' };

it('загружает список только по кнопке, выделяет текущий и не показывает пустой IP', async () => {
  request.mockResolvedValue(result);
  const storage = vi.spyOn(Storage.prototype, 'setItem');
  render(<AccountSessions url="/a" />);
  expect(request).not.toHaveBeenCalled();
  fireEvent.click(screen.getByText('Показать сеансы'));
  await screen.findByText('Сеансы Telegram · 2');
  expect(within(screen.getByRole('list', { name: 'Текущий сеанс' })).getByText('Estonia')).toBeInTheDocument();
  expect(screen.getByText('Другие устройства (1)')).toBeInTheDocument();
  expect(screen.queryByText(/IP:/)).toBeNull();
  expect(screen.queryByText(/не сообщил IP/)).toBeNull();
  expect(storage).not.toHaveBeenCalled();
  expect(request).toHaveBeenCalledWith('POST', '/a/authorizations', { refresh: true }, expect.anything());
});

it('показывает IP только при наличии и обрабатывает неактивное подключение', async () => {
  request.mockResolvedValueOnce({ ...result, sessions: [{ ...current, ip: '203.0.113.8' }] })
    .mockResolvedValueOnce({ state: 'inactive', sessions: [], total: 0, checkedAt: null, source: 'telegram' });
  render(<AccountSessions url="/a" />);
  fireEvent.click(screen.getByText('Показать сеансы'));
  await screen.findByText('IP: 203.0.113.8');
  fireEvent.click(screen.getByText('Обновить сеансы'));
  await screen.findByText(/Подключение не активно/);
  expect(screen.queryByText('IP: 203.0.113.8')).toBeNull();
});

it('отбрасывает поздний ответ предыдущей карточки', async () => {
  let resolve: (value: typeof result) => void = () => {};
  request.mockImplementationOnce(() => new Promise(done => { resolve = done; }));
  const view = render(<AccountSessions url="/old" />);
  fireEvent.click(screen.getByText('Показать сеансы'));
  const signal = request.mock.calls[0][3].signal as AbortSignal;
  view.rerender(<AccountSessions url="/new" />);
  expect(signal.aborted).toBe(true);
  await act(async () => { resolve(result); });
  expect(screen.queryByText('Estonia')).toBeNull();
  expect(screen.getByText('Показать сеансы')).toBeInTheDocument();
});

it('показывает понятную ошибку, позволяя повторить запрос', async () => {
  request.mockRejectedValue(new Error('403'));
  render(<AccountSessions url="/a" />);
  fireEvent.click(screen.getByText('Показать сеансы'));
  await screen.findByRole('alert');
  expect(screen.getByText('Показать сеансы')).toBeEnabled();
});
