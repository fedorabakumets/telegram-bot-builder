/** @fileoverview Проверка строки IP, отмены устаревших запросов и отсутствия фонового опроса. */
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { AccountConnectionIp } from './account-connection-ip';

const request = vi.hoisted(() => vi.fn());
vi.mock('@/queryClient', () => ({ apiRequest: request }));

/** Создаёт ответ Telegram со стабильным временем проверки. */
function active(ip = '2.26.2.170') {
  return { state: 'active', ip, checkedAt: '2026-12-13T01:00:00Z', source: 'telegram' };
}
beforeEach(() => { request.mockReset(); });
afterEach(() => { cleanup(); vi.useRealTimers(); vi.restoreAllMocks(); });

it('показывает IP и время Telegram без чтения секретов и записи в хранилища', async () => {
  request.mockResolvedValue(active());
  const storage = vi.spyOn(Storage.prototype, 'setItem');
  render(<AccountConnectionIp url="/a" />);
  expect(screen.getByText('Определяем IP…')).toBeInTheDocument();
  expect(await screen.findByText('2.26.2.170')).toBeInTheDocument();
  expect(document.querySelector('time')).toHaveAttribute('dateTime', '2026-12-13T01:00:00Z');
  expect(request).toHaveBeenCalledWith('POST', '/a/connection-info', {}, expect.objectContaining({ signal: expect.any(AbortSignal) }));
  expect(storage).not.toHaveBeenCalled();
});

it('показывает IPv6 и обновляет существующий клиент по кнопке', async () => {
  request.mockResolvedValue(active('2001:4860:4860::8888'));
  render(<AccountConnectionIp url="/a" />);
  await screen.findByText('2001:4860:4860::8888');
  fireEvent.click(screen.getByRole('button', { name: 'Обновить IP' }));
  await screen.findByText('2001:4860:4860::8888');
  expect(request).toHaveBeenLastCalledWith('POST', '/a/connection-info', { refresh: true }, expect.anything());
});

it.each([
  ['inactive', 'Подключение не активно'],
])('отображает отсутствие IP для состояния %s', async (state, text) => {
  request.mockResolvedValue({ state, ip: null, checkedAt: null, source: 'telegram' });
  render(<AccountConnectionIp url="/a" />);
  expect(await screen.findByText(text)).toBeInTheDocument();
  expect(document.querySelector('time')).toBeNull();
});

it('не показывает строку и сообщение при пустом IP Telegram', async () => {
  request.mockResolvedValue({ state: 'unavailable', ip: null, checkedAt: null, source: 'telegram' });
  const view = render(<AccountConnectionIp url="/a" />);
  await act(async () => {});
  expect(view.container).toBeEmptyDOMElement();
});

it('помечает прежний IP как последний при ошибке обновления', async () => {
  request.mockResolvedValueOnce(active()).mockRejectedValueOnce(new Error('Ошибка сервера'));
  render(<AccountConnectionIp url="/a" />);
  await screen.findByText('2.26.2.170');
  fireEvent.click(screen.getByRole('button', { name: 'Обновить IP' }));
  await screen.findByText('Не удалось обновить IP');
  expect(screen.getByText('Последний IP: 2.26.2.170')).toBeInTheDocument();
});

it('не переносит старый IP и поздний ответ при смене карточки', async () => {
  let resolveOld: (value: ReturnType<typeof active>) => void = () => {};
  request.mockImplementationOnce(() => new Promise(resolve => { resolveOld = resolve; }))
    .mockResolvedValueOnce(active('149.154.167.51'));
  const view = render(<AccountConnectionIp url="/old" />);
  const signal = request.mock.calls[0][3].signal as AbortSignal;
  view.rerender(<AccountConnectionIp url="/new" />);
  expect(signal.aborted).toBe(true);
  await screen.findByText('149.154.167.51');
  await act(async () => { resolveOld(active()); });
  expect(screen.queryByText('2.26.2.170')).toBeNull();
});

it('не опрашивает API при повторном рендере и отменяет запрос при закрытии', async () => {
  vi.useFakeTimers();
  request.mockResolvedValue(active());
  const view = render(<AccountConnectionIp url="/a" />);
  await act(async () => {});
  view.rerender(<AccountConnectionIp url="/a" />);
  act(() => { vi.advanceTimersByTime(30000); });
  expect(request).toHaveBeenCalledTimes(1);
  const signal = request.mock.calls[0][3].signal as AbortSignal;
  view.unmount();
  expect(signal.aborted).toBe(true);
});
