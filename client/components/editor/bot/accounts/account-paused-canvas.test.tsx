/** @fileoverview Проверка статуса сессии и сохранения привязок на холсте после обновления списка. */
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { BotAccountCanvasCard } from './BotAccountCanvasCard';
import { BotDemoAccountContext, BotDemoAccountSetting } from './bot-demo-account-setting';
import { useProjectTelegramAccounts } from './use-project-telegram-accounts';

const request = vi.hoisted(() => vi.fn());
vi.mock('@/queryClient', () => ({ apiRequest: request }));
afterEach(() => { cleanup(); request.mockReset(); });
const bot = { id: 'project-bot-7', name: 'Бот проекта', username: 'testbot' };

/**
 * Показывает одну карточку и выбор связанного с ней аккаунта в настройках бота.
 * @returns Тестовая область с обновлением через тот же обработчик, что и у панели.
 */
function Fixture() {
  const model = useProjectTelegramAccounts(9, [bot], 5);
  const card = model.accounts[0];
  if (!card) return null;
  return <BotDemoAccountContext.Provider value={model}>
    <BotAccountCanvasCard account={card} linkedBots={model.bots.filter(item => card.botIds.includes(item.id))}
      selected={!!model.selectedAccount} position={{ top: 0, left: 0 }} scale={1}
      onSelect={() => model.selectAccount(card.id)} />
    <BotDemoAccountSetting tokenId={7} />
    <button onClick={() => void model.refreshAccounts()}>Обновить</button>
    <button onClick={() => model.changeBotAccount(bot.id, null)}>Отвязать</button>
    <span>{model.bots[0]?.pausedAccountName}</span>
    <span>{model.selectedLiveAccount?.paused && 'Пауза в панели'}</span>
  </BotDemoAccountContext.Provider>;
}

it('показывает паузу в открытой карточке и сохраняет бота при возобновлении', async () => {
  const client = new QueryClient();
  const account = { id: 4, name: 'Профиль', status: 'connected', sessionKind: 'phone', botIds: [7] };
  request.mockResolvedValueOnce({ canManage: true, accounts: [account] })
    .mockResolvedValueOnce({ canManage: true, accounts: [{ ...account, paused: true }] })
    .mockResolvedValue({ canManage: true, accounts: [{ ...account, paused: false }] });
  render(<QueryClientProvider client={client}><Fixture /></QueryClientProvider>);
  const card = await screen.findByRole('button', { name: 'Профиль' });
  expect(card).toHaveTextContent('Подключён');
  fireEvent.click(card);
  fireEvent.click(screen.getByText('Обновить'));
  await screen.findByText('Пауза в панели');
  expect(card).toHaveTextContent('На паузе');
  expect(card).toHaveTextContent('Боты: 1');
  expect(card).toHaveAttribute('aria-pressed', 'true');
  expect(screen.getByRole('combobox')).toBeDisabled();
  expect(screen.getByRole('combobox')).toHaveTextContent('Профиль · На паузе');
  fireEvent.click(screen.getByText('Отвязать'));
  expect(request).toHaveBeenCalledTimes(2);
  fireEvent.click(screen.getByText('Обновить'));
  await screen.findByText('Подключён');
  expect(card).toHaveTextContent('Боты: 1');
  expect(screen.queryByText('Пауза в панели')).toBeNull();
  expect(screen.getByRole('combobox')).toBeEnabled();
  expect(request.mock.calls.every(([method]) => method === 'GET')).toBe(true);
});
