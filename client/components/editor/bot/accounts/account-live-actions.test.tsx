/** @fileoverview Проверяет вход по номеру и подтверждение переноса сессий. */
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { AccountLiveSession } from './account-live-session';
import { AccountMigrationActions } from './account-migration-actions';

const api = vi.hoisted(() => vi.fn());
vi.mock('@/queryClient', () => ({ apiRequest: api }));
/** Этап входа предыдущего теста не должен влиять на открытие следующей формы. */
afterEach(() => { sessionStorage.clear(); vi.resetAllMocks(); });

const path = '/api/projects/9/telegram-accounts/migration';

it('показывает введённый номер при подтверждении кода и пароля', async () => {
  api.mockResolvedValueOnce({ stage: 'code' }).mockResolvedValueOnce({ stage: 'password' });
  render(<AccountLiveSession url="/api/projects/9/telegram-accounts/4" onSaved={vi.fn()} />);
  const phone = screen.getByLabelText('Номер телефона');
  fireEvent.change(phone, { target: { value: '+12025550142' } });
  fireEvent.submit(phone.closest('form')!);
  const code = await screen.findByLabelText('Код из Telegram');
  expect(screen.getByText('+12025550142')).toBeInTheDocument();
  fireEvent.submit(code.closest('form')!);
  await screen.findByLabelText('Пароль двухэтапной проверки');
  expect(screen.getByText('+12025550142')).toBeInTheDocument();
});
const groups = [{ id: 5, botIds: [5, 62], botNames: ['Первый', 'Второй'], disposition: 'create' as const, matchingIdentityGroupIds: [] }];

/** Открывает действия переноса с отдельным клиентом кеша. */
function renderMigration() {
  return render(
    <QueryClientProvider client={new QueryClient()}>
      <AccountMigrationActions path={path} actorId={100} groups={groups} onChanged={vi.fn()} />
    </QueryClientProvider>,
  );
}

/** Оба окна сохраняют импорт tdata без подсказки Desktop. */
it.each([true, false])('скрывает подсказку Telegram Desktop, компактная форма %s', async compact => {
  const url = '/api/projects/9/telegram-accounts/4';
  render(<AccountLiveSession compactImport={compact} url={url} onSaved={vi.fn()} />);
  expect(screen.queryByText(/Уже вошли в Telegram Desktop/)).toBeNull();
  expect(screen.getByRole('option', { name: /tdata/i })).toBeInTheDocument();
  expect(api).not.toHaveBeenCalled();
  api.mockResolvedValueOnce({ stage: 'code' });
  fireEvent.submit(screen.getByLabelText('Номер телефона').closest('form')!);
  await screen.findByLabelText('Код из Telegram');
  expect(screen.queryByText(/Уже вошли в Telegram Desktop/)).toBeNull();
  expect(api.mock.calls[0][1]).toBe(url + '/auth/send-code');
  expect(api).toHaveBeenCalledTimes(1);
});

it('не предлагает перенос, если локальная среда его не подтверждает', async () => {
  api.mockResolvedValue({ canApply: false, operations: [] });
  renderMigration();
  expect(await screen.findByText(/Перенос недоступен в текущей среде/)).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: /Перенести группу/ })).not.toBeInTheDocument();
});

it('объясняет отсутствие воркера и обновляет доступность по запросу', async () => {
  api.mockResolvedValueOnce({ canApply: false, availabilityReason: 'worker-unavailable', operations: [] })
    .mockResolvedValueOnce({ canApply: true, operations: [] });
  renderMigration();
  expect(await screen.findByText(/не видит локальный воркер проекта/)).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Проверить снова' }));
  expect(await screen.findByRole('button', { name: 'Перенести группу #5' })).toBeInTheDocument();
});

it('отправляет перенос только после подтверждения и сохраняет ключ при повторе', async () => {
  const failure = new Error('Воркер не подтвердил остановку');
  api.mockImplementation((method: string) => method === 'POST'
    ? Promise.reject(failure) : Promise.resolve({ canApply: true, operations: [] }));
  renderMigration();
  fireEvent.click(await screen.findByRole('button', { name: 'Перенести группу #5' }));
  expect(api.mock.calls.every(([method]) => method !== 'POST')).toBe(true);
  fireEvent.click(screen.getByRole('button', { name: 'Подтвердить перенос' }));
  expect(await screen.findByRole('alert')).toHaveTextContent(failure.message);
  const retry = await screen.findByRole('button', { name: 'Подтвердить перенос' });
  fireEvent.click(retry);
  const calls = api.mock.calls.filter(([method]) => method === 'POST');
  expect(calls).toHaveLength(2);
  expect(calls[0][2]).toEqual({ migrationId: expect.any(String), groupId: 5 });
  expect(calls[1][2]).toEqual(calls[0][2]);
});
