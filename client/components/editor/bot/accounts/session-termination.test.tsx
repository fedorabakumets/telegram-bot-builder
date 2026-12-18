/** @fileoverview Проверка подтверждений отзыва сеансов без выполнения настоящих Telegram-запросов. */
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { AccountSessions } from './account-sessions';

const request = vi.hoisted(() => vi.fn());
vi.mock('@/queryClient', () => ({ apiRequest: request }));
afterEach(() => { cleanup(); request.mockReset(); });
const current = { id: null, current: true, device: 'Конструктор', app: '', platform: '', country: '', region: '',
  ip: null, createdAt: null, lastActiveAt: null };
const other = { ...current, id: 'a'.repeat(64), current: false, device: 'Телефон', country: 'Estonia' };
const snapshot = { state: 'active', sessions: [current, other], total: 2, checkedAt: '2026-12-13T00:00:00Z', source: 'telegram' };
/** Открывает только список синтетических авторизаций. */
async function open() {
  request.mockResolvedValueOnce(snapshot);
  render(<AccountSessions url="/a" />);
  fireEvent.click(screen.getByText('Показать сеансы'));
  await screen.findByText('Сеансы Telegram · 2');
}

it('отмена не отправляет отзыв, а текущий сеанс не имеет кнопки завершения', async () => {
  await open();
  expect(within(screen.getByRole('list', { name: 'Текущий сеанс' })).queryByRole('button')).toBeNull();
  fireEvent.click(screen.getByText('Другие устройства (1)'));
  fireEvent.click(screen.getByRole('button', { name: 'Завершить сеанс: Телефон' }));
  expect(within(screen.getByRole('alertdialog')).getByText(/Телефон/)).toBeInTheDocument();
  fireEvent.click(within(screen.getByRole('alertdialog')).getByText('Отмена'));
  expect(request).toHaveBeenCalledTimes(1);
});

it('после подтверждения завершает выбранный сеанс и обновляет список', async () => {
  await open();
  request.mockResolvedValueOnce({ success: true }).mockResolvedValueOnce({ ...snapshot, sessions: [current], total: 1 });
  fireEvent.click(screen.getByText('Другие устройства (1)'));
  fireEvent.click(screen.getByRole('button', { name: 'Завершить сеанс: Телефон' }));
  /** Строка в name задаёт точное совпадение доступного имени кнопки подтверждения. */
  fireEvent.click(within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Завершить сеанс' }));
  await screen.findByText('Сеансы Telegram · 1');
  expect(request).toHaveBeenCalledWith('POST', '/a/authorizations/revoke', { scope: 'one', sessionId: other.id, confirm: true });
  expect(screen.queryByText('Другие устройства (1)')).toBeNull();
});

it('массовое действие требует подтверждения и блокирует повторную отправку', async () => {
  await open();
  let resolve: (value: { success: boolean }) => void = () => {};
  request.mockImplementationOnce(() => new Promise(done => { resolve = done; }))
    .mockResolvedValueOnce({ ...snapshot, sessions: [current], total: 1 });
  fireEvent.click(screen.getByText('Завершить все, кроме текущего'));
  const confirm = within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Завершить все, кроме текущего' });
  fireEvent.click(confirm); fireEvent.click(confirm);
  expect(request.mock.calls.filter(call => call[1].endsWith('/revoke'))).toHaveLength(1);
  expect(request).toHaveBeenCalledWith('POST', '/a/authorizations/revoke', { scope: 'all', confirm: true });
  await act(async () => { resolve({ success: true }); });
  await screen.findByText('Сеансы Telegram · 1');
});

it('показывает отказ Telegram без ложного удаления устройств', async () => {
  await open();
  request.mockRejectedValueOnce(new Error('Telegram разрешает действие спустя 24 часа'));
  fireEvent.click(screen.getByText('Завершить все, кроме текущего'));
  fireEvent.click(within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Завершить все, кроме текущего' }));
  await screen.findByText('Telegram разрешает действие спустя 24 часа');
  expect(screen.getByText('Сеансы Telegram · 2')).toBeInTheDocument();
});
