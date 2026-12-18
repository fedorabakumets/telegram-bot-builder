/** @fileoverview Проверка преобразования сессии в tdata и отказа доступа без настоящих секретов. */
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { AccountConnectionFields } from './account-connection-fields';

vi.mock('@/queryClient', () => ({ apiRequest: vi.fn() }));
afterEach(() => { cleanup(); vi.restoreAllMocks(); vi.unstubAllGlobals(); });

it('показывает строку с иконкой и скачивает архив без записи в хранилище', async () => {
  const request = vi.fn().mockResolvedValue({ ok: true, blob: async () => new Blob(['zip']) });
  vi.stubGlobal('fetch', request);
  const create = vi.fn().mockReturnValue('blob:test');
  vi.stubGlobal('URL', { createObjectURL: create, revokeObjectURL: vi.fn() });
  const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
  const storage = vi.spyOn(Storage.prototype, 'setItem');
  render(<AccountConnectionFields url="/test" />);
  expect(screen.getByText('Telegram Desktop (tdata)')).toBeInTheDocument();
  expect(screen.queryByLabelText('Локальный пароль (необязательно)')).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'Скачать сессию в формате tdata' }));
  await screen.findByText('Сессия преобразована в tdata. Архив готов к скачиванию.');
  expect(request).toHaveBeenCalledWith('/test/export-tdata', expect.objectContaining({ body: JSON.stringify({ passcode: '' }) }));
  expect(create).toHaveBeenCalledOnce();
  expect(click).toHaveBeenCalledOnce();
  expect(storage).not.toHaveBeenCalled();
});

it('показывает понятную ошибку 403 без скачивания', async () => {
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: false, status: 403,
    json: async () => ({ message: 'Требуется личный вход владельца аккаунта' }) }));
  render(<AccountConnectionFields url="/test" />);
  fireEvent.click(screen.getByRole('button', { name: 'Скачать сессию в формате tdata' }));
  await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent('Требуется личный вход владельца аккаунта'));
});
