/** @fileoverview Проверка ручного запуска SpamBot без автоматической отправки сообщений. */
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { AccountSpamCheck } from './account-spam-check';
const request = vi.hoisted(() => vi.fn());
vi.mock('@/queryClient', () => ({ apiRequest: request }));
afterEach(() => { cleanup(); vi.useRealTimers(); request.mockReset(); });

it('запускается только по кнопке и показывает ответ и время проверки', async () => {
  request.mockResolvedValue({ status: 'clear', text: 'Ваш аккаунт свободен от каких-либо ограничений.', checkedAt: '2026-12-13T04:43:00Z' });
  render(<AccountSpamCheck url="/account/6" />);
  expect(request).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole('button', { name: 'Проверить спам-блок' }));
  expect(await screen.findByText('Ограничений нет')).toBeInTheDocument();
  expect(screen.getByText('Ваш аккаунт свободен от каких-либо ограничений.')).toBeInTheDocument();
  expect(request).toHaveBeenCalledWith('POST', '/account/6/spam-check', {}, expect.anything());
  expect(request).toHaveBeenCalledTimes(1);
});

it('показывает ошибку без автоматического повтора', async () => {
  request.mockRejectedValue(new Error('Telegram ограничил частоту запросов'));
  render(<AccountSpamCheck url="/account/6" />);
  fireEvent.click(screen.getByRole('button', { name: 'Проверить спам-блок' }));
  expect(await screen.findByRole('alert')).toHaveTextContent('Telegram ограничил частоту запросов');
  expect(screen.queryByText('Ограничений нет')).toBeNull();
  expect(request).toHaveBeenCalledTimes(1);
});

/** Подробности скрываются, но полученный родителем статус остаётся действующим. */
it('скрывает ответ через десять секунд без сброса краткого статуса', async () => {
  vi.useFakeTimers();
  const result = { status: 'clear', text: 'Ответ бота', checkedAt: '2026-12-13T04:43:00Z' };
  request.mockResolvedValue(result);
  const onResult = vi.fn();
  render(<AccountSpamCheck url="/account/6" compact onResult={onResult} />);
  await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Проверить спам-блок' })); });
  expect(screen.getByText('Ответ бота')).toBeInTheDocument();
  act(() => vi.advanceTimersByTime(10000));
  expect(screen.queryByText('Ответ бота')).toBeNull();
  expect(onResult).toHaveBeenLastCalledWith(result);
  expect(onResult).toHaveBeenCalledTimes(2);
  expect(screen.getByRole('button', { name: 'Проверить спам-блок' })).toBeInTheDocument();
});
