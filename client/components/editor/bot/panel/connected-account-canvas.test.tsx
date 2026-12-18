/** @fileoverview Проверка перехода к общему холсту после подключения юзербота. */
import { useState } from 'react';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import type { BotProject, BotToken } from '@shared/schema';
import { BotControlPanel } from './BotControlPanel';

const select = vi.hoisted(() => vi.fn());
vi.mock('../bot-control-context', () => ({ useBotControl: () => ({
  allBotStatuses: [], allBotInfos: [], startOfflineAllMutation: {}, restartAllBotsMutation: {},
}) }));
vi.mock('@/components/editor/header/hooks/use-telegram-auth', () => ({ useTelegramAuth: () => ({ user: { id: 5 } }) }));
vi.mock('@/components/editor/header/hooks/use-telegram-login', () => ({ useTelegramLogin: () => ({}) }));
vi.mock('@/types/telegram-user', () => ({ isGuest: () => false }));
vi.mock('./BotControlPanelHeader', () => ({ BotControlPanelHeader: () => null }));
vi.mock('../accounts/bot-demo-account-setting', async () => ({
  BotDemoAccountContext: (await import('react')).createContext(null),
}));
vi.mock('../accounts/use-project-telegram-accounts', () => ({
  useProjectTelegramAccounts: (projectId: number) => ({ projectId, selectAccount: select }),
}));
vi.mock('../accounts/BotAccountsWorkspace', () => ({
  BotAccountsWorkspace: ({ renderCanvas }: {
    /** Отрисовка аккаунта на общем холсте. */
    renderCanvas?: (cards: { /** Название аккаунта. */ name: string }[]) => React.ReactNode;
  }) => renderCanvas?.([{ name: 'Юзербот' }]) ?? 'Отдельный холст',
}));
vi.mock('../canvas/BotsCanvasWorkspace', () => ({
  BotsCanvasWorkspace: ({ tokens, accounts }: {
    /** Боты выбранного проекта. */
    tokens: BotToken[];
    /** Карточки того же проекта. */
    accounts: { /** Название аккаунта. */ name: string }[];
  }) => <p>{tokens[0].name} и {accounts[0].name}</p>,
}));
vi.mock('../project/ProjectBotsList', () => ({ ProjectBotsList: () => null }));
vi.mock('../add-bot/AddBotDialog', () => ({
  AddBotDialog: ({ onAccountConnected, projectForNewBot }: {
    /** Событие подтверждения. */
    onAccountConnected: (project: number, account: number) => void;
    /** Проект подключения. */
    projectForNewBot: number;
  }) => <button onClick={() => onAccountConnected(projectForNewBot, 42)}>Войти</button>,
}));

/** Моделирует смену проекта с повторным монтированием вкладки. */
function Fixture({ target }: { /** Выбранный проект. */ target: number }) {
  const [id, change] = useState(1);
  return <BotControlPanel key={id} currentProjectId={id} onProjectChange={change}
    projects={[{ id: 1 }, { id: 2 }] as BotProject[]} projectsLoading={false}
    allTokens={[[{ id: 1, name: 'Бот 1' }], [{ id: 2, name: 'Бот 2' }]] as BotToken[][]}
    showAddBot projectForNewBot={target} newBotToken="" setNewBotToken={vi.fn()} isParsingBot={false}
    createBotMutation={{ isPending: false }} handleAddBot={vi.fn()} />;
}

afterEach(() => { cleanup(); localStorage.removeItem('bot-tab-view-mode'); vi.clearAllMocks(); });

it.each([1, 2])('после подключения в проекте %i показывает ботов и аккаунты вместе', target => {
  localStorage.setItem('bot-tab-view-mode', 'list');
  render(<Fixture target={target} />);
  fireEvent.click(screen.getByText('Войти'));
  expect(screen.getByText(`Бот ${target} и Юзербот`)).toBeInTheDocument();
  expect(select).toHaveBeenCalledWith(null);
});
