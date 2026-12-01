/** @fileoverview Просмотр проекта скрывает чужих ботов; общий обзор и адресные групповые действия сохраняются. */
import { fireEvent, cleanup, render } from '@testing-library/react';
import type { ComponentProps } from 'react';
import type { BotProject, BotToken } from '@shared/schema';
import { afterEach, expect, it, vi } from 'vitest';
const control = vi.hoisted(() => ({ restart: vi.fn(), start: vi.fn(), add: vi.fn(), project: vi.fn(), statuses: [], infos: [] }));
vi.mock('../bot-control-context', () => ({ useBotControl: () => ({ allBotInfos: control.infos, allBotStatuses: control.statuses,
  setShowAddBot: control.add, setProjectForNewBot: control.project,
  restartAllBotsMutation: { isPending: false, mutate: control.restart }, startOfflineAllMutation: { isPending: false, mutate: control.start },
}) }));
vi.mock('./EmptyBotsState', () => ({
  /** Пустой проект сохраняет адресную команду подключения, без зависимой от авторизации декорации. */
  EmptyBotsState: (props: ComponentProps<typeof import('./EmptyBotsState').EmptyBotsState>) => <button onClick={props.onAddBot}>Подключить в пустой проект</button>,
}));
vi.mock('../project/ProjectHeader', () => ({
  /** Показывает идентичность проекта и вызывает настоящие групповые обработчики владельца списка. */
  ProjectHeader: (props: ComponentProps<typeof import('../project/ProjectHeader').ProjectHeader>) => <header data-testid={`header-${props.projectId}`}>
    <button onClick={props.onCollapseAll}>Свернуть {props.projectId}</button><button onClick={props.onExpandAll}>Развернуть {props.projectId}</button>
    <button onClick={props.onRestartAll}>Перезапуск {props.projectId}</button><button onClick={props.onStartOfflineAll}>Офлайн {props.projectId}</button>
  </header>,
}));
vi.mock('../project/ProjectBotsList', () => ({
  /** Читает настоящий общий снимок collapse-флагов без тяжёлого содержимого карточек. */
  ProjectBotsList: (props: ComponentProps<typeof import('../project/ProjectBotsList').ProjectBotsList>) => <div data-testid={`list-${props.project.id}`}>
    {props.projectTokens.map(token => <output key={token.id} data-testid={`collapsed-${token.id}`}>{String(props.collapsedState?.[token.id] ?? props.projectTokens.length > 3)}</output>)}
  </div>,
}));
vi.mock('../canvas/BotsCanvasWorkspace', () => ({
  /** Фиксирует проект и токены холста без запуска запросов и browser-геометрии. */
  BotsCanvasWorkspace: (props: ComponentProps<typeof import('../canvas/BotsCanvasWorkspace').BotsCanvasWorkspace>) => <output data-testid={`canvas-${props.project.id}`}>{props.tokens.map(token => token.id).join(',')}</output>,
}));
import { BotManagementInterface } from './BotManagementInterface';
afterEach(() => { cleanup(); control.restart.mockClear(); control.start.mockClear(); control.project.mockClear(); control.add.mockClear(); });

const projects = [1, 2, 3].map(id => ({ id, name: `Проект${id}` })) as BotProject[];
const allTokens = [[{ id: 11 }], [21, 22, 23, 24].map(id => ({ id })), []] as BotToken[][];

it('без выбранного проекта показывает общий обзор и сохраняет независимость групповых действий', () => {
  const view = render(<BotManagementInterface projects={projects} allTokens={allTokens} viewMode="list" />);
  expect([...view.container.querySelectorAll('header')].map(header => header.getAttribute('data-testid'))).toEqual(['header-1', 'header-2', 'header-3']);
  expect(view.getByTestId('list-1')).toBeInTheDocument(); expect(view.getByTestId('list-2')).toBeInTheDocument();
  fireEvent.click(view.getByText('Развернуть 2'));
  for (const id of [21, 22, 23, 24]) expect(view.getByTestId(`collapsed-${id}`)).toHaveTextContent('false');
  fireEvent.click(view.getByText('Свернуть 1'));
  expect(view.getByTestId('collapsed-11')).toHaveTextContent('true');
  expect(view.getByTestId('collapsed-21')).toHaveTextContent('false');
  fireEvent.click(view.getByText('Перезапуск 1')); fireEvent.click(view.getByText('Офлайн 1'));
  expect(control.restart).toHaveBeenCalledExactlyOnceWith(1); expect(control.start).toHaveBeenCalledExactlyOnceWith(1);
  fireEvent.click(view.getByText('Подключить в пустой проект'));
  expect(control.project).toHaveBeenCalledExactlyOnceWith(3); expect(control.add).toHaveBeenCalledExactlyOnceWith(true);
});

it('в списке выбранного проекта показывает только его токены и корректно переключается на другой либо пустой проект', () => {
  const content = (id: number) => <BotManagementInterface projects={projects} allTokens={allTokens} currentProjectId={id} viewMode="list" />;
  const view = render(content(2));
  expect(view.getByTestId('list-2')).toBeInTheDocument();
  expect(view.queryByTestId('list-1')).not.toBeInTheDocument(); expect(view.queryByTestId('header-3')).not.toBeInTheDocument();
  expect(view.queryByTestId('collapsed-11')).not.toBeInTheDocument();
  view.rerender(content(1));
  expect(view.getByTestId('collapsed-11')).toBeInTheDocument(); expect(view.queryByTestId('list-2')).not.toBeInTheDocument();
  view.rerender(content(3));
  expect(view.queryByTestId('list-1')).not.toBeInTheDocument(); expect(view.queryByTestId('list-2')).not.toBeInTheDocument();
  fireEvent.click(view.getByText('Подключить в пустой проект'));
  expect(control.project).toHaveBeenCalledExactlyOnceWith(3);
});

it('холст получает только выбранный проект и соответствующий ему исходный индекс токенов', () => {
  const view = render(<BotManagementInterface projects={projects} allTokens={allTokens} currentProjectId={2} viewMode="canvas" />);
  expect(view.getByTestId('canvas-2')).toHaveTextContent('21,22,23,24');
  expect(view.queryByTestId('canvas-1')).not.toBeInTheDocument();
});

it.each(['list', 'canvas'] as const)('неизвестный projectId в режиме%s не подставляет чужой проект', viewMode => {
  const view = render(<BotManagementInterface projects={projects} allTokens={allTokens} currentProjectId={999} viewMode={viewMode} />);
  expect(view.container.querySelector('[data-testid^="list-"], [data-testid^="canvas-"], header')).toBeNull();
  expect(view.queryByText('Подключить в пустой проект')).not.toBeInTheDocument();
});
