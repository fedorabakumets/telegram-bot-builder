/** @fileoverview Проверка выдачи полей подключения на вымышленных значениях. */
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { AccountConnectionFields } from './account-connection-fields';

const request = vi.hoisted(() => vi.fn());
vi.mock('@/queryClient', () => ({ apiRequest: request }));
vi.mock('./account-proxy-country', () => ({ AccountProxyCountry: () => null }));
beforeEach(() => {
  request.mockImplementation(async (_method, url) => url.endsWith('/connection-info')
    ? { state: 'inactive', ip: null, checkedAt: null, source: 'telegram' } : { value: 'пример' });
});
afterEach(() => { cleanup(); vi.useRealTimers(); vi.unstubAllGlobals(); request.mockReset(); });

it('копирует одно значение без предварительной загрузки и показа', async () => {
  const writeText = vi.fn().mockResolvedValue(undefined);
  vi.stubGlobal('navigator', { clipboard: { writeText } });
  render(<AccountConnectionFields url="/test" />);
  expect(request.mock.calls.some(([, url]) => url.endsWith('/reveal'))).toBe(false);
  request.mockResolvedValueOnce({ value: 'тестовая строка' });
  fireEvent.click(screen.getByLabelText('Копировать Строка сессии'));
  await screen.findByText('Скопировано');
  expect(writeText).toHaveBeenCalledWith('тестовая строка');
  expect(request).toHaveBeenCalledWith('POST', '/test/reveal', { field: 'sessionString' }, expect.anything());
  expect(screen.queryByText('тестовая строка')).toBeNull();
});

it('скрывает значение через 30 секунд и при смене карточки', async () => {
  vi.useFakeTimers();
  const view = render(<AccountConnectionFields key="a" url="/a" />);
  await act(async () => { fireEvent.click(screen.getByLabelText('Показать API Hash')); });
  expect(screen.getByText('пример')).toBeInTheDocument();
  act(() => { vi.advanceTimersByTime(30000); });
  expect(screen.queryByText('пример')).toBeNull();
  await act(async () => { fireEvent.click(screen.getByLabelText('Показать API ID')); });
  expect(screen.getByText('пример')).toBeInTheDocument();
  view.rerender(<AccountConnectionFields key="b" url="/b" />);
  expect(screen.queryByText('пример')).toBeNull();
});

/** Подробности прокси не требуют автоматической загрузки секретов. */
it('показывает параметры прокси и раскрывает только запрошенный пароль', async () => {
  render(<AccountConnectionFields url="/test" proxy={{ type: 'socks5', host: 'proxy.example.org', port: 1080, hasPassword: true }} />);
  expect(screen.getByText('proxy.example.org')).toBeInTheDocument();
  expect(screen.getByText('1080')).toBeInTheDocument();
  expect(screen.getByLabelText('Показать Логин прокси')).toBeInTheDocument();
  expect(request).not.toHaveBeenCalled();
  fireEvent.click(screen.getByLabelText('Показать Пароль прокси'));
  await screen.findByText('пример');
  expect(request).toHaveBeenCalledWith('POST', '/test/reveal', { field: 'proxyPassword' }, expect.anything());
});
