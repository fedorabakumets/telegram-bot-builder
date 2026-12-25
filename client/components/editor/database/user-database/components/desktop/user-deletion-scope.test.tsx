/** @fileoverview Подтверждение удаления пользователя у одного или всех ботов в таблице и карточке. */
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { afterEach, expect, it, vi } from 'vitest';
import type { UserBotData } from '@shared/schema';
import { apiRequest } from '@/queryClient';
import { DesktopActionsCell } from './desktop-actions-cell';
import { MobileUserCard } from '../mobile/mobile-user-card';
import { HeaderActions } from '../header/header-actions';
import { useDeleteUser } from '../../hooks/mutations/use-delete-user';
import { useDeleteAllUsers } from '../../hooks/mutations/use-delete-all-users';

const toast = vi.hoisted(() => vi.fn());
vi.mock('@/hooks/use-toast', () => ({ useToast: () => ({ toast }) }));
vi.mock('@/queryClient', () => ({ apiRequest: vi.fn() }));
afterEach(() => { cleanup(); vi.clearAllMocks(); });

/** Общая строка имеет токен последнего бота, который не определяет область удаления. */
const user = {
  userId: '123', projectId: 12, tokenId: 7, firstName: 'Иван',
  botMemberships: [{ tokenId: 7, name: 'Первый' }, { tokenId: 8, username: 'second', name: 'Второй' }],
} as unknown as UserBotData;

/**
 * Связывает реальные хуки удаления с кнопками в разных режимах отображения.
 * @param view - Представление списка.
 * @param tokenId - Фильтр бота в заголовке.
 */
function show(view: 'table' | 'card' | 'header', tokenId: number | null) {
  vi.mocked(apiRequest).mockResolvedValue({ invalidated: true, deletedUsers: 1, deletedMessages: 2 });
  /** Проверяет полный путь от подтверждения до адреса запроса. @returns Нужное представление. */
  function Actions() {
    const params = { projectId: 12, selectedTokenId: tokenId, refetchUsers: vi.fn(), refetchStats: vi.fn() };
    const props = { user, index: 0, tokenId, formatUserName: () => 'Иван', deleteUserMutation: useDeleteUser(params) };
    const bulk = useDeleteAllUsers(params);
    if (view === 'header') return <HeaderActions projectId={12} projectName="Тест" selectedTokenId={tokenId} onDeleteAll={() => bulk.mutate()} />;
    if (view === 'card') return <MobileUserCard {...props} />;
    return <table><tbody><tr><DesktopActionsCell {...props} /></tr></tbody></table>;
  }
  render(<QueryClientProvider client={new QueryClient()}><Actions /></QueryClientProvider>);
  fireEvent.click(screen.getByLabelText(view === 'header' ? 'Очистить данные пользователей' : 'Удалить пользователя: Иван'));
}

it('требует выбрать область, сбрасывает выбор при отмене и удаляет у второго бота', async () => {
  show('table', null);
  expect(screen.getByText('Удалить пользователя')).toHaveProperty('disabled', true);
  fireEvent.change(screen.getByLabelText('Область удаления'), { target: { value: 'all' } });
  fireEvent.click(screen.getByText('Отмена'));
  expect(apiRequest).not.toHaveBeenCalled();
  fireEvent.click(screen.getByLabelText('Удалить пользователя: Иван'));
  expect(screen.getByLabelText('Область удаления')).toHaveProperty('value', '');
  fireEvent.change(screen.getByLabelText('Область удаления'), { target: { value: '8' } });
  expect(screen.getByText(/только у бота «@second»/)).toBeTruthy();
  fireEvent.click(screen.getByText('Удалить пользователя'));
  await waitFor(() => expect(apiRequest).toHaveBeenCalledWith('DELETE', '/api/projects/12/users/123?tokenId=8'));
});

it('в компактной карточке не расширяет выбранный фильтр и сообщает об ошибке очистки памяти', async () => {
  show('card', 8);
  expect(screen.queryByLabelText('Область удаления')).toBeNull();
  vi.mocked(apiRequest).mockResolvedValueOnce({ invalidated: false });
  fireEvent.click(screen.getByText('Удалить пользователя'));
  await waitFor(() => expect(toast).toHaveBeenCalledWith(expect.objectContaining({ variant: 'destructive' })));
  expect(apiRequest).toHaveBeenCalledWith('DELETE', '/api/projects/12/users/123?tokenId=8');
});

it('отправляет явное подтверждение удаления пользователя во всём проекте', async () => {
  show('card', null);
  fireEvent.change(screen.getByLabelText('Область удаления'), { target: { value: 'all' } });
  expect(apiRequest).not.toHaveBeenCalled();
  fireEvent.click(screen.getByText('Удалить у всех ботов'));
  await waitFor(() => expect(apiRequest).toHaveBeenCalledWith('DELETE', '/api/projects/12/users/123?allBots=true'));
});

it.each([8, null])('массовая очистка учитывает фильтр %s', async tokenId => {
  show('header', tokenId);
  expect(screen.getByText(tokenId ? /только у бота №8/ : /у всех ботов проекта/)).toBeTruthy();
  expect(apiRequest).not.toHaveBeenCalled();
  fireEvent.click(screen.getByText('Удалить данные'));
  await waitFor(() => expect(apiRequest).toHaveBeenCalledWith('DELETE',
    '/api/projects/12/users?' + (tokenId ? 'tokenId=8' : 'allBots=true')));
});
