/** @fileoverview Проверка удаления через карточку аккаунта с тестовым транспортом. */
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import type { ProjectTelegramAccount } from '@shared/project-telegram-accounts';
import { AccountDetailPanel } from './account-detail-panel';
import { clearAccountLogin } from './clear-account-login';
import { emptyMockAccountProxy } from './mock-account-fixtures';

const request = vi.hoisted(() => vi.fn());
vi.mock('@/queryClient', () => ({ apiRequest: request }));
vi.mock('./use-account-phone', () => ({ useAccountPhone: () => undefined }));
vi.mock('./account-connection-ip', () => ({
  /** Изолирует чтение IP, отдельно проверяемое тестами строки подключения. */
  AccountConnectionIp: () => null,
}));
const url = '/api/projects/9/telegram-accounts/4';
const disconnect = 'Отключить сессию';
const remove = 'Удалить аккаунт';
afterEach(() => { cleanup(); request.mockReset(); });

/**
 * Открывает карточку без паузы с вымышленными метаданными и тестовым сеансом.
 * @param options - Роль, доступность данных проекта и состояние подключения
 * @returns Наблюдатели обновления списка и закрытия карточки
 */
function openCard({ canManage = true, demo = false, empty = false, busy = false } = {}) {
  const onSaved = vi.fn();
  const onClose = vi.fn();
  const onRemoved = vi.fn(() => clearAccountLogin('1:9:', url, '4'));
  const live: ProjectTelegramAccount = {
    id: 4, projectId: 9, name: 'Тестовый аккаунт', maskedPhone: null, telegramName: null,
    telegramUserId: null, telegramUsername: null, botIds: empty ? [] : [8], proxy: null,
    status: empty ? 'disconnected' : 'connected', paused: false, sessionKind: empty ? null : 'phone',
  };
  render(<AccountDetailPanel
    account={{ id: '4', name: live.name, maskedPhone: 'Номер не указан', proxy: emptyMockAccountProxy,
      sessionKind: empty ? null : 'phone', status: live.status, botIds: empty ? [] : ['project-bot-8'] }}
    liveAccount={demo ? null : live} canManage={canManage} busy={busy} url={url} bots={[]}
    onSaved={onSaved} onClose={onClose} onRemoved={onRemoved} onSessionImport={vi.fn()} onProfileLoaded={vi.fn()}
    onToggleBot={vi.fn()} onProxyChange={vi.fn()} />);
  return { onSaved, onClose, onRemoved };
}

/**
 * Открывает подтверждение без отправки команды серверу.
 * @param name - Действие в карточке
 * @returns Область подтверждения
 */
function confirmDialog(name: string) {
  fireEvent.click(screen.getByRole('button', { name }));
  expect(request).not.toHaveBeenCalled();
  return within(screen.getByRole('alertdialog'));
}

it.each([{ canManage: false }, { demo: true }])('ограничивает доступ к изменению аккаунта при %j', options => {
  openCard(options);
  expect(screen.queryByRole('button', { name: disconnect })).toBeNull();
  expect(screen.queryByRole('button', { name: remove })).toBeNull();
});

it('позволяет удалить пустую карточку без отключения сессии', () => {
  openCard({ empty: true });
  expect(screen.queryByRole('button', { name: disconnect })).toBeNull();
  expect(screen.getByRole('button', { name: remove })).toBeEnabled();
});

it('блокирует действия во время сохранения привязок', () => {
  openCard({ busy: true });
  expect(screen.queryByRole('button', { name: disconnect })).toBeNull();
  expect(screen.getByRole('button', { name: remove })).toBeDisabled();
});

it('отмена удаления оставляет карточку без изменений', () => {
  const { onSaved, onClose } = openCard();
  fireEvent.click(confirmDialog(remove).getByRole('button', { name: 'Отмена' }));
  expect(screen.queryByRole('alertdialog')).toBeNull();
  expect(request).not.toHaveBeenCalled();
  expect(onClose).not.toHaveBeenCalled();
  expect(onSaved).not.toHaveBeenCalled();
});

it('подтверждает удаление один раз и обновляет список только после ответа', async () => {
  const { onClose, onSaved, onRemoved } = openCard();
  sessionStorage.setItem('telegram-login-stage:' + url, 'code');
  let finish!: () => void;
  request.mockReturnValueOnce(new Promise(resolve => { finish = () => resolve({ success: true }); }));
  const dialog = confirmDialog(remove);
  expect(dialog.getByText('Тестовый аккаунт')).toBeInTheDocument();
  expect(dialog.getByText(/Привязки к ботам.*\(1\)/)).toBeInTheDocument();
  const button = dialog.getByRole('button', { name: 'Удалить из проекта' });
  fireEvent.click(button);
  fireEvent.click(button);
  expect(request).toHaveBeenCalledTimes(1);
  expect(request.mock.calls[0].slice(0, 3)).toEqual(['POST', url + '/delete', { confirm: true }]);
  expect(onSaved).not.toHaveBeenCalled();
  expect(onClose).not.toHaveBeenCalled();
  finish();
  await waitFor(() => expect(onClose).toHaveBeenCalledTimes(1));
  expect(onSaved).toHaveBeenCalledTimes(1);
  expect(onRemoved).toHaveBeenCalledTimes(1);
  expect(sessionStorage.getItem('telegram-login-stage:' + url)).toBeNull();
});

/** Ответ для старой карточки обновляет данные, сохраняя новую панель открытой. */
it('не закрывает следующую карточку при позднем ответе', async () => {
  const previous = openCard();
  let finish!: () => void;
  request.mockReturnValueOnce(new Promise(resolve => { finish = () => resolve({ success: true }); }));
  fireEvent.click(confirmDialog(remove).getByRole('button', { name: 'Удалить из проекта' }));
  cleanup();
  const next = openCard();
  finish();
  await waitFor(() => expect(previous.onSaved).toHaveBeenCalledTimes(1));
  expect(previous.onRemoved).toHaveBeenCalledTimes(1);
  expect(previous.onClose).not.toHaveBeenCalled();
  expect(next.onClose).not.toHaveBeenCalled();
});

it('скрывает открытые данные даже при последующей отмене удаления', async () => {
  openCard();
  request.mockResolvedValueOnce({ value: 'вымышленный пример' });
  fireEvent.click(screen.getByRole('button', { name: 'Показать API ID' }));
  await screen.findByText('вымышленный пример');
  fireEvent.click(screen.getByRole('button', { name: remove }));
  fireEvent.click(screen.getByRole('button', { name: 'Отмена' }));
  expect(screen.queryByText('вымышленный пример')).toBeNull();
  expect(request).toHaveBeenCalledTimes(1);
});

it('показывает ошибку и позволяет подтвердить повторно после отказа сервера', async () => {
  const { onClose, onSaved } = openCard();
  request.mockRejectedValueOnce(new Error('Сначала остановите бота')).mockResolvedValueOnce({ success: true });
  const dialog = confirmDialog(remove);
  fireEvent.click(dialog.getByRole('button', { name: 'Удалить из проекта' }));
  expect(await screen.findByRole('alert')).toHaveTextContent('Сначала остановите бота');
  expect(onClose).not.toHaveBeenCalled();
  expect(onSaved).not.toHaveBeenCalled();
  fireEvent.click(dialog.getByRole('button', { name: 'Удалить из проекта' }));
  await waitFor(() => expect(onClose).toHaveBeenCalledTimes(1));
  expect(request).toHaveBeenCalledTimes(2);
});
