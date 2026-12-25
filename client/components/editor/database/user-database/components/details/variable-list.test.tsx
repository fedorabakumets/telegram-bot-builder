/** @fileoverview Проверки подтверждения и выбора бота в панели переменных. */
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { afterEach, expect, it, vi } from 'vitest';
import type { UserBotData } from '@shared/schema';
import { apiRequest } from '@/queryClient';
import { VariableList } from './variable-list';
vi.mock('@/queryClient', () => ({ apiRequest: vi.fn() }));
afterEach(() => { cleanup(); vi.resetAllMocks(); });

/** Показывает сводную карточку с одинаковым ключом у двух ботов. */
function show() {
  const user = { projectId: 12, userId: '123', userData: { city: 'Омск' },
    botMemberships: [7, 8].map(tokenId => ({ tokenId, name: String(tokenId),
      userData: { city: 'Омск', __fsm_state__: 'шаг' } })) } as unknown as UserBotData;
  vi.mocked(apiRequest).mockResolvedValue({ notified: true });
  render(<QueryClientProvider client={new QueryClient()}><VariableList user={user} questions={{}} /></QueryClientProvider>);
}

it('требует выбрать бота, сохраняет переменные при отмене и удаляет только выбранный ключ', async () => {
  show();
  expect(screen.getByLabelText('Удалить переменную city')).toHaveProperty('disabled', true);
  fireEvent.change(screen.getByRole('combobox'), { target: { value: '8' } });
  expect(screen.queryByText('__fsm_state__')).toBeNull();
  fireEvent.click(screen.getByLabelText('Удалить переменную city'));
  fireEvent.click(screen.getByText('Отмена'));
  expect(apiRequest).not.toHaveBeenCalled();
  fireEvent.click(screen.getByLabelText('Удалить переменную city'));
  fireEvent.click(screen.getByText('Удалить'));
  await waitFor(() => expect(apiRequest).toHaveBeenCalledWith('DELETE',
    '/api/projects/12/users/123/variables', { tokenId: 8, key: 'city' }));
});

it('подтверждает явную очистку только для выбранного бота', async () => {
  show();
  fireEvent.change(screen.getByRole('combobox'), { target: { value: '7' } });
  fireEvent.click(screen.getByText('Удалить все переменные'));
  expect(apiRequest).not.toHaveBeenCalled();
  fireEvent.click(screen.getByText('Удалить'));
  await waitFor(() => expect(apiRequest).toHaveBeenCalledWith('DELETE',
    '/api/projects/12/users/123/variables', { tokenId: 7, all: true }));
});
