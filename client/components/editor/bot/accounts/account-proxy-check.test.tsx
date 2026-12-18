/** @fileoverview Проверка явного запуска диагностики прокси без фоновых обращений. */
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { AccountProxyCheck } from './account-proxy-check';
const request = vi.hoisted(() => vi.fn());
vi.mock('@/queryClient', () => ({ apiRequest: request }));
afterEach(() => { cleanup(); request.mockReset(); });
it('проверяет соединение только по кнопке и показывает время', async () => {
  request.mockResolvedValue({ success: true, durationMs: 150, checkedAt: '2026-12-13T05:30:00Z' });
  render(<AccountProxyCheck url="/account/9" />); expect(request).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole('button', { name: 'Проверить подключение' }));
  expect(await screen.findByRole('status')).toHaveTextContent('Подключение работает · 150 мс');
  expect(request).toHaveBeenCalledWith('POST', '/account/9/proxy/check-connection', {}, expect.anything());
});
it('показывает отказ без автоматического повтора', async () => {
  request.mockRejectedValue(new Error('Прокси не ответил'));
  render(<AccountProxyCheck url="/account/9" />);
  fireEvent.click(screen.getByRole('button', { name: 'Проверить подключение' }));
  expect(await screen.findByRole('alert')).toHaveTextContent('Прокси не ответил'); expect(request).toHaveBeenCalledTimes(1);
});
