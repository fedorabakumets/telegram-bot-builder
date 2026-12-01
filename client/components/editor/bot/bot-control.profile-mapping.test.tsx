/** @fileoverview Настоящий контекст и интерфейс сохраняют индекс getMe при незагруженном профиле другого проекта. */
import { cleanup, render } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ComponentProps } from 'react';
import { afterEach, expect, it, vi } from 'vitest';
vi.mock('./hooks/use-bot-queries', () => {
  const data = { projects: [{ id: 12, name: 'Другой' }, { id: 28, name: 'Выбранный' }], projectsLoading: false,
    allTokens: [[{ id: 120 }], [{ id: 280 }]], allTokensFlat: [], allBotStatuses: [],
    allBotInfos: [undefined, { id: 280, first_name: 'Профиль проекта28', username: 'profile28', is_bot: true,
      can_join_groups: true, can_read_all_group_messages: false, supports_inline_queries: false }], refetchStatuses: () => {} };
  return { useBotQueries: () => data };
});
vi.mock('./hooks/use-bot-project-events', () => ({ useBotProjectEvents: () => {} }));
vi.mock('./hooks/use-bot-mutations', () => {
  const mutation = { isPending: false, mutate: () => {}, mutateAsync: async () => undefined };
  return { useBotMutations: () => ({ startBotMutation: mutation, stopBotMutation: mutation, deleteBotMutation: mutation,
    restartAllBotsMutation: mutation, startOfflineAllMutation: mutation, createBotMutation: mutation,
    parseBotInfoMutation: mutation, updateBotInfoMutation: mutation, attachExistingTokenMutation: mutation, isParsingBot: false }) };
});
vi.mock('./profile/BotProfileSheet', () => ({ BotProfileSheet: () => null }));
vi.mock('./panel/BotControlPanel', async () => {
  const { BotManagementInterface } = await import('./panel/BotManagementInterface');
  /** Передаёт данные в настоящий интерфейс, который читает настоящий BotControlProvider. */
  const BotControlPanel = (props: ComponentProps<typeof import('./panel/BotControlPanel').BotControlPanel>) =>
    <BotManagementInterface projects={props.projects} allTokens={props.allTokens} currentProjectId={props.currentProjectId} viewMode="list" />;
  return { BotControlPanel };
});
vi.mock('./project/ProjectBotsList', () => ({
  /** Наблюдает профиль, уже связанный настоящим интерфейсом с проектом и токенами. */
  ProjectBotsList: (props: ComponentProps<typeof import('./project/ProjectBotsList').ProjectBotsList>) =>
    <output data-testid="profile" data-project={props.project.id} data-token={props.projectTokens[0]?.id}>{props.projectBotInfo?.first_name ?? 'Нет профиля'}</output>,
}));
import { BotControl } from './bot-control';
afterEach(cleanup);

it.each([28, 12])('не сдвигает профиль второго проекта в пустой слот первого при выборе%s', projectId => {
  const client = new QueryClient();
  const view = render(<QueryClientProvider client={client}><BotControl projectId={projectId} /></QueryClientProvider>);
  const profile = view.getByTestId('profile');
  expect(profile).toHaveAttribute('data-project', String(projectId));
  expect(profile).toHaveAttribute('data-token', String(projectId === 28 ? 280 : 120));
  expect(profile).toHaveTextContent(projectId === 28 ? 'Профиль проекта28' : 'Нет профиля');
});
