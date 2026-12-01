/** @fileoverview Терминал следует выбранному проекту, сохраняя чужие вкладки без чужого DOM. */
import { useEffect, type ReactNode } from 'react';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { afterEach, expect, it, vi } from 'vitest';
import { ActiveTerminalsProvider, useActiveTerminals } from '../bot/contexts/ActiveTerminalsContext';
import { TerminalPanel } from './TerminalPanel';

const snapshot = vi.hoisted(() => ({ tokens: [{ id: 8, projectId: 12, name: 'A' }, { id: 9, projectId: 28, name: 'B' }] }));
vi.mock('../bot/hooks/use-bot-queries', () => ({ useBotQueries: () => ({ allTokensFlat: snapshot.tokens,
  allBotStatuses: [{ tokenId: 9, status: 'running' }] }) }));
vi.mock('./BotTerminal', () => ({ BotTerminal: ({ projectId }: { /** Проект живого журнала. */ projectId: number }) =>
  <div data-testid="live-project">{projectId}</div> }));
vi.mock('./LaunchHistoryViewer', () => ({ LaunchHistoryViewer: () => <div data-testid="history">История</div> }));
vi.mock('./TerminalTabs', () => ({ TerminalTabs: ({ projectControl }: { /** Настоящая проводка выбора проекта. */ projectControl: ReactNode }) => <>{projectControl}</> }));
vi.mock('@/components/ui/tab-header', () => ({ TabHeader: ({ children }: { /** Содержимое шапки. */ children: ReactNode }) => <header>{children}</header> }));
vi.mock('../database/user-database/components/header/project-selector', () => ({ ProjectSelector: ({ selectedProjectId, projects, onSelect }: {
  /** Выбранный проект. */ selectedProjectId: number;
  /** Доступные проекты. */ projects: { /** ID проекта. */ id: number; /** Название. */ name: string }[];
  /** Переключение рабочей области. */ onSelect: (id: number) => void;
}) => <select aria-label="Проект терминала" value={selectedProjectId} onChange={event => onSelect(Number(event.target.value))}>
  {projects.map(project => <option key={project.id} value={project.id}>{project.name}</option>)}</select> }));

/** Подготавливает существующую вкладку без серверных запросов. */
function Existing({ history = false }: { /** Открыть сохранённую историю вместо живого потока. */ history?: boolean }) {
  const { addTerminal, openHistoryTab } = useActiveTerminals();
  useEffect(() => {
    if (history) openHistoryTab({ projectId: 12, tokenId: 8, botName: 'A', launchId: 5, launchStartedAt: null });
    else addTerminal({ projectId: 12, tokenId: 8, botName: 'A', isRunning: false });
  }, [addTerminal, openHistoryTab, history]);
  return null;
}
/** Показывает количество сохранённых записей независимо от смонтированного DOM. */
function Memory() {
  const { terminals } = useActiveTerminals();
  return <output data-testid="memory">{terminals.map(terminal => terminal.projectId).join(',')}</output>;
}
afterEach(() => { cleanup(); snapshot.tokens = [{ id: 8, projectId: 12, name: 'A' }, { id: 9, projectId: 28, name: 'B' }]; });

it('переходит 12→35безботов→28running→12existing, сохраняя память и правильный селектор', () => {
  const client = new QueryClient(); const change = vi.fn();
  const projects = [{ id: 12, name: 'A' }, { id: 35, name: 'Пустой' }, { id: 28, name: 'B' }];
  /** Меняет только текущую рабочую область, сохраняя настоящий глобальный контекст вкладок. */
  const element = (id: number) => <QueryClientProvider client={client}><ActiveTerminalsProvider><Existing /><Memory />
    <TerminalPanel currentProjectId={id} allProjects={projects} onProjectChange={change} />
  </ActiveTerminalsProvider></QueryClientProvider>;
  const view = render(element(12));
  expect(screen.getByTestId('live-project')).toHaveTextContent('12');
  view.rerender(element(35));
  expect(screen.queryByTestId('live-project')).toBeNull();
  expect(screen.getByRole('combobox', { name: 'Проект терминала' })).toHaveValue('35');
  fireEvent.change(screen.getByRole('combobox'), { target: { value: '28' } });
  expect(change).toHaveBeenCalledWith(28);
  view.rerender(element(28));
  expect(screen.getByTestId('live-project')).toHaveTextContent('28');
  expect(screen.getByTestId('memory')).toHaveTextContent('12,28');
  view.rerender(element(12));
  expect(screen.getAllByTestId('live-project')).toHaveLength(1);
  expect(screen.getByTestId('live-project')).toHaveTextContent('12');
  expect(screen.getByTestId('memory')).toHaveTextContent('12,28');
});

it('сохраняет локальную историю при ещё не загруженных метаданных токенов', () => {
  snapshot.tokens = [];
  render(<QueryClientProvider client={new QueryClient()}><ActiveTerminalsProvider><Existing history />
    <TerminalPanel currentProjectId={12} />
  </ActiveTerminalsProvider></QueryClientProvider>);
  expect(screen.getByTestId('history')).toBeInTheDocument();
});
