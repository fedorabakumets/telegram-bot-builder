/** @fileoverview Проверка приостановки и возобновления в панели Telegram-аккаунта. */
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import type { AccountDetailPanelProps } from './account-detail-types';
import { AccountDetailPanel } from './account-detail-panel';
import { emptyMockAccountProxy } from './mock-account-fixtures';

const request = vi.hoisted(() => vi.fn());
vi.mock('@/queryClient', () => ({ apiRequest: request }));
vi.mock('./use-account-phone', () => ({ useAccountPhone: () => undefined }));
const url = '/api/projects/9/telegram-accounts/4';
const pause = 'Приостановить сессию';
const resume = 'Возобновить сессию';
afterEach(() => { cleanup(); request.mockReset(); });

/**
 * Готовит карточку с привязанным ботом и тестовыми метаданными.
 * @param paused - Состояние паузы на сервере.
 * @returns Свойства панели.
 */
function props(paused: boolean): AccountDetailPanelProps {
  return {
    url, canManage: true, bots: [{ id: '8', name: 'Бот', username: 'test' }],
    account: { id: '4', name: 'Тест', maskedPhone: '•••• 40', proxy: emptyMockAccountProxy,
      sessionKind: 'phone', status: 'connected', botIds: ['8'], paused },
    liveAccount: { id: 4, name: 'Тест', projectId: 9, telegramName: null, telegramUsername: null,
      telegramUserId: '123', maskedPhone: '•••• 40', botIds: [8], sessionKind: 'phone',
      status: 'connected', paused, proxy: null },
    onSaved: vi.fn(), onClose: vi.fn(), onRemoved: vi.fn(), onSessionImport: vi.fn(),
    onProfileLoaded: vi.fn(), onToggleBot: vi.fn(), onProxyChange: vi.fn(),
  };
}

it.each([false, true])('переключает паузу из состояния %s один раз без сброса карточки', async paused => {
  const panel = props(paused);
  const view = render(<AccountDetailPanel {...panel} />);
  let finish!: () => void;
  request.mockReturnValueOnce(new Promise(resolve => { finish = () => resolve({ success: true }); }));
  const button = screen.getByRole('button', { name: paused ? resume : pause });
  fireEvent.click(button);
  fireEvent.click(button);
  expect(request).toHaveBeenCalledTimes(1);
  expect(request).toHaveBeenCalledWith('POST', url + (paused ? '/resume' : '/pause'), {});
  /** Удаление недоступно до завершения смены состояния. */
  expect(screen.queryByRole('button', { name: 'Отключить сессию' })).toBeNull();
  expect(screen.getByRole('button', { name: 'Удалить аккаунт' })).toBeDisabled();
  expect(panel.onSaved).not.toHaveBeenCalled();
  finish();
  await waitFor(() => expect(panel.onSaved).toHaveBeenCalledTimes(1));
  expect(panel.onRemoved).not.toHaveBeenCalled();
  expect(panel.onClose).not.toHaveBeenCalled();
  view.rerender(<AccountDetailPanel {...props(!paused)} />);
  expect(screen.getByRole('button', { name: paused ? pause : resume })).toBeEnabled();
  expect(screen.getByRole('checkbox')).toBeChecked();
});

it('на паузе показывает сохранённые настройки и исключает сетевые действия Telegram', async () => {
  const panel = props(true);
  panel.liveAccount!.proxy = { type: 'socks5', host: 'proxy.example', port: 1080, hasPassword: false };
  render(<AccountDetailPanel {...panel} />);
  expect(screen.getByText('Сессия на паузе')).toBeVisible();
  expect(screen.getByText('proxy.example')).toBeVisible();
  expect(screen.getByRole('checkbox')).toBeDisabled();
  expect(screen.getByRole('button', { name: 'Показать API ID' })).toBeEnabled();
  expect(screen.queryByRole('button', { name: /Показать профиль|Проверить спам|Показать сеансы|Проверить подключение/ })).toBeNull();
  expect(request).not.toHaveBeenCalled();
  request.mockResolvedValueOnce({ proxies: [{ id: 'second', type: 'http', host: 'other.example', port: 8080 }] });
  fireEvent.click(screen.getByRole('button', { name: 'Сохранённые прокси' }));
  expect(await screen.findByRole('button', { name: 'Выбрать' })).toBeDisabled();
});

it('показывает отказ сервера и оставляет повторное действие доступным', async () => {
  const panel = props(false);
  render(<AccountDetailPanel {...panel} />);
  request.mockRejectedValueOnce(new Error('Остановите ботов'));
  fireEvent.click(screen.getByRole('button', { name: pause }));
  expect(await screen.findByRole('alert')).toHaveTextContent('Остановите ботов');
  expect(screen.getByRole('button', { name: pause })).toBeEnabled();
  expect(panel.onSaved).not.toHaveBeenCalled();
});

it('не позволяет участнику менять состояние сессии', () => {
  render(<AccountDetailPanel {...props(false)} canManage={false} />);
  expect(screen.queryByRole('button', { name: pause })).toBeNull();
});

it('не позволяет переносить привязку бота с другого аккаунта на паузе', () => {
  const panel = props(false);
  render(<AccountDetailPanel {...panel} bots={[{ id: '9', name: 'Бот', username: 'test', pausedAccountName: 'Второй' }]} />);
  expect(screen.getByRole('checkbox')).toBeDisabled();
  expect(screen.getByText('Для переноса возобновите сессию «Второй».')).toBeVisible();
});

it('отменяет загрузку профиля при получении статуса паузы из другой вкладки', () => {
  const panel = props(false);
  request.mockReturnValueOnce(new Promise(() => {}));
  const view = render(<AccountDetailPanel {...panel} />);
  fireEvent.click(screen.getByRole('button', { name: 'Показать профиль Telegram' }));
  expect(screen.getByRole('button', { name: pause })).toBeDisabled();
  const signal = request.mock.calls[0][3].signal;
  expect(signal.aborted).toBe(false);
  view.rerender(<AccountDetailPanel {...props(true)} />);
  expect(signal.aborted).toBe(true);
  expect(screen.getByRole('button', { name: resume })).toBeEnabled();
});
