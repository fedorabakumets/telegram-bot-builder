/** @fileoverview Настольный и мобильный layout передают текущий проект панели терминала. */
import type { ReactNode } from 'react';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { ActiveTerminalsProvider } from '../contexts/ActiveTerminalsContext';
import { BotLayout } from './BotLayout';

const device = vi.hoisted(() => ({ desktop: true }));
vi.mock('@/components/editor/properties/hooks/use-media-query', () => ({ useMediaQuery: () => device.desktop }));
vi.mock('../canvas/use-bot-view-mode', () => ({ useBotViewMode: () => ({ viewMode: 'list' }) }));
vi.mock('./BotsPanel', () => ({ BotsPanel: () => <div>Боты</div> }));
vi.mock('@/components/ui/resizable', () => ({
  ResizablePanelGroup: ({ children }: { /** Дочерние панели. */ children: ReactNode }) => <div>{children}</div>,
  ResizablePanel: ({ children }: { /** Дочерняя панель. */ children: ReactNode }) => <div>{children}</div>,
  ResizableHandle: () => null,
}));
vi.mock('../../terminal/TerminalPanel', () => ({ TerminalPanel: ({ currentProjectId, allProjects, onProjectChange }: {
  /** Текущий проект. */ currentProjectId: number;
  /** Список проектов. */ allProjects: { /** ID проекта. */ id: number; /** Название. */ name: string }[];
  /** Переключение проекта. */ onProjectChange: (id: number) => void;
}) => <button data-testid="terminal-scope" onClick={() => onProjectChange(allProjects[1].id)}>{currentProjectId}</button> }));
afterEach(cleanup);

it.each([true, false])('передаёт проект, список и callback терминалу; desktop=%s', async desktop => {
  device.desktop = desktop;
  const change = vi.fn();
  render(<ActiveTerminalsProvider><BotLayout projectId={35} projectName="Пустой"
    allProjects={[{ id: 35, name: 'Пустой' }, { id: 28, name: 'Тест' }]} onProjectChange={change} />
  </ActiveTerminalsProvider>);
  if (!desktop) fireEvent.click(screen.getByRole('button', { name: 'Терминал', exact: true }));
  const scope = await screen.findByTestId('terminal-scope');
  expect(scope).toHaveTextContent('35');
  fireEvent.click(scope);
  expect(change).toHaveBeenCalledWith(28);
});
