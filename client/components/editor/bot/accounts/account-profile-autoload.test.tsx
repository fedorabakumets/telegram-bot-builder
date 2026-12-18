/** @fileoverview Проверка явного чтения профиля без подключения Telegram при открытии холста. */
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import type { ComponentProps } from 'react';
import { afterEach, expect, it, vi } from 'vitest';
import { BotAccountsWorkspace } from './BotAccountsWorkspace';
import { emptyMockAccountProxy } from './mock-account-fixtures';

const request = vi.hoisted(() => vi.fn());
vi.mock('@/queryClient', () => ({ apiRequest: request }));
vi.mock('./use-account-phone', () => ({ useAccountPhone: () => undefined }));
vi.mock('@/components/editor/properties/hooks/use-media-query', () => ({ useMediaQuery: () => false }));
vi.mock('./account-connection-fields', () => ({ AccountConnectionFields: () => null }));
vi.mock('./account-migration-preview', () => ({ AccountMigrationPreview: () => null }));
vi.mock('./BotAccountsCanvas', () => ({ BotAccountsCanvas: () => null }));
afterEach(() => { cleanup(); request.mockReset(); });

/**
 * Собирает вымышленную модель подтверждённого аккаунта без паузы и ключей Telegram.
 * @param actorId - Владелец интерфейса
 * @param projectId - Текущий проект
 * @returns Модель для проверки жизненного цикла панели
 */
function model(actorId = 1, projectId = 9) {
  const account = { id: '4', name: 'Профиль из БД', maskedPhone: '•••• 12', proxy: emptyMockAccountProxy,
    status: 'connected' as const, botIds: [], sessionKind: 'phone' as const };
  return {
    actorId, projectId, path: `/api/projects/${projectId}/telegram-accounts`, demo: false,
    canManage: true, busy: false, pending: false, error: false, accounts: [account], selectedAccount: account,
    selectedLiveAccount: { id: 4, projectId, name: account.name, telegramName: account.name,
      telegramUserId: '1', telegramUsername: null, maskedPhone: account.maskedPhone, status: 'connected',
      sessionKind: 'phone', paused: false, botIds: [], proxy: null }, bots: [], selectAccount: vi.fn(), refreshAccounts: vi.fn(),
    toggleBot: vi.fn(), importSession: vi.fn(), updateProxy: vi.fn(), createAccount: vi.fn(),
  } as unknown as ComponentProps<typeof BotAccountsWorkspace>['model'];
}

/**
 * Рисует имена карточек, чтобы отдельно наблюдать кэш полного профиля.
 * @param cards - Карточки рабочей области
 * @returns Тестовая область холста
 */
function canvas(cards: ComponentProps<typeof BotAccountsWorkspace>['model']['accounts']) {
  return <div data-testid="cards">{cards.map(card => card.name).join(', ')}</div>;
}

it('не запрашивает профили при открытии и обновлении списка подтверждённых аккаунтов', () => {
  const initial = model();
  const view = render(<BotAccountsWorkspace model={initial} renderCanvas={canvas} />);
  expect(screen.getByTestId('cards')).toHaveTextContent('Профиль из БД');
  expect(request).not.toHaveBeenCalled();
  view.rerender(<BotAccountsWorkspace model={{ ...initial,
    accounts: [...initial.accounts, { ...initial.accounts[0], id: '5' }] }} renderCanvas={canvas} />);
  expect(request).not.toHaveBeenCalled();
});

it('загружает профиль только по явной кнопке и обновляет карточку', async () => {
  request.mockResolvedValueOnce({ firstName: 'Явно загруженный профиль', id: '1', phone: '+123' });
  render(<BotAccountsWorkspace model={model()} renderCanvas={canvas} />);
  fireEvent.click(screen.getByRole('button', { name: 'Показать профиль Telegram' }));
  await waitFor(() => expect(screen.getByTestId('cards')).toHaveTextContent('Явно загруженный профиль'));
  expect(request).toHaveBeenCalledTimes(1);
  expect(request).toHaveBeenCalledWith('POST', '/api/projects/9/telegram-accounts/4/profile', {}, expect.anything());
  expect(screen.getByRole('button', { name: 'Обновить профиль' })).toBeInTheDocument();
});

it.each([[1, 10], [2, 9]])('очищает профиль при смене владельца или проекта (%s, %s)', async (actor, project) => {
  request.mockResolvedValueOnce({ firstName: 'Старый приватный профиль', id: '1', phone: '+123' });
  const view = render(<BotAccountsWorkspace model={model()} renderCanvas={canvas} />);
  fireEvent.click(screen.getByRole('button', { name: 'Показать профиль Telegram' }));
  await waitFor(() => expect(screen.getByTestId('cards')).toHaveTextContent('Старый приватный профиль'));
  view.rerender(<BotAccountsWorkspace model={model(actor, project)} renderCanvas={canvas} />);
  expect(screen.getByTestId('cards')).toHaveTextContent('Профиль из БД');
  expect(screen.queryByText('Старый приватный профиль')).toBeNull();
  view.rerender(<BotAccountsWorkspace model={model()} renderCanvas={canvas} />);
  expect(screen.getByTestId('cards')).toHaveTextContent('Профиль из БД');
  expect(request).toHaveBeenCalledTimes(1);
});

/** Открытие соседнего аккаунта сохраняет первое окно и не подключает Telegram автоматически. */
it('держит два окна аккаунтов открытыми и закрывает каждое отдельно', async () => {
  const first = model();
  const second = { ...first.accounts[0], id: '5', name: 'Второй аккаунт' };
  const initial = { ...first, accounts: [...first.accounts, second] };
  const view = render(<BotAccountsWorkspace model={initial} renderCanvas={canvas} />);
  view.rerender(<BotAccountsWorkspace model={{ ...initial, selectedAccount: second }} renderCanvas={canvas} />);
  await waitFor(() => expect(screen.getAllByRole('separator', { name: 'Ширина панели аккаунта' })).toHaveLength(2));
  expect(screen.getByRole('heading', { name: 'Профиль из БД' })).toBeInTheDocument();
  expect(screen.getByRole('heading', { name: 'Второй аккаунт' })).toBeInTheDocument();
  fireEvent.click(screen.getAllByRole('button', { name: 'Закрыть настройки аккаунта' })[0]);
  expect(screen.queryByRole('heading', { name: 'Профиль из БД' })).toBeNull();
  expect(screen.getByRole('heading', { name: 'Второй аккаунт' })).toBeInTheDocument();
  expect(request).not.toHaveBeenCalled();
});
