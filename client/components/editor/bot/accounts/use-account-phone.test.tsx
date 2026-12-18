/** @fileoverview Проверка чтения сохранённого телефона без загрузки профиля Telegram. */
import { cleanup, renderHook, waitFor } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { useAccountPhone } from './use-account-phone';
const request = vi.hoisted(() => vi.fn());
vi.mock('@/queryClient', () => ({ apiRequest: request }));
afterEach(() => { cleanup(); sessionStorage.clear(); request.mockReset(); });

it('показывает полный сохранённый номер без запроса профиля Telegram', async () => {
  request.mockResolvedValue({ value: '12025550142' });
  const view = renderHook(() => useAccountPhone('/account/4', true));
  await waitFor(() => expect(view.result.current).toBe('+12025550142'));
  expect(request).toHaveBeenCalledWith('POST', '/account/4/reveal', { field: 'phone' }, expect.anything());
  expect(request).toHaveBeenCalledTimes(1);
});

it('не читает номер отключённой сессии и скрывает номер предыдущего аккаунта', async () => {
  request.mockResolvedValue({ value: '+12025550142' });
  const view = renderHook(({ url, enabled }) => useAccountPhone(url, enabled), { initialProps: { url: '/a', enabled: false } });
  expect(request).not.toHaveBeenCalled();
  view.rerender({ url: '/a', enabled: true });
  await waitFor(() => expect(view.result.current).toBe('+12025550142'));
  view.rerender({ url: '/b', enabled: false });
  expect(view.result.current).toBeUndefined();
});

/** Повторное открытие не должно снова показывать маску и отправлять запрос. */
it('сразу восстанавливает номер при повторном открытии и изолирует другого владельца', async () => {
  request.mockResolvedValue({ value: '+12025550142' });
  const first = renderHook(() => useAccountPhone('/a', true, '42:9:4'));
  expect(first.result.current).toBeNull();
  await waitFor(() => expect(first.result.current).toBe('+12025550142'));
  first.unmount();
  const second = renderHook(() => useAccountPhone('/a', true, '42:9:4'));
  expect(second.result.current).toBe('+12025550142');
  expect(request).toHaveBeenCalledTimes(1);
  request.mockReturnValue(new Promise(() => {}));
  const other = renderHook(() => useAccountPhone('/a', true, '77:9:4'));
  expect(other.result.current).toBeNull();
});
