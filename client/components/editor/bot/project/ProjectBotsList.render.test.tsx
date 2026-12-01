/** @fileoverview Изменение соседнего бота не повторяет строки списка и не сбрасывает черновик карточки. */
import { fireEvent, cleanup, render } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import type { BotProject, BotToken } from '@shared/schema';
import type { BotStatusResponse } from '../bot-types';
const state = vi.hoisted(() => ({ statuses: [] as BotStatusResponse[], renders: vi.fn(), collapse: new Map<number, (collapsed: boolean) => void>() }));
vi.mock('../bot-control-context', () => ({ useBotControl: () => ({ allBotStatuses: state.statuses }) }));
vi.mock('../card/BotCard', async () => {
  const { useState } = await import('react');
  /** Сохраняет собственный черновик как настоящая карточка, фиксируя только вызовы строки. */
  function BotCard(props: { /** Токен строки. */ token: BotToken; /** Флаг сворачивания. */ defaultCollapsed: boolean; /** Команда строки. */ onCollapseChange: (collapsed: boolean) => void; /** Живой статус. */ isThisTokenRunning: boolean }) {
    state.renders(props.token.id); state.collapse.set(props.token.id, props.onCollapseChange);
    const [draft, setDraft] = useState('');
    return <div data-testid={`card-${props.token.id}`} data-running={props.isThisTokenRunning} data-collapsed={props.defaultCollapsed}>
      <input aria-label={`draft-${props.token.id}`} value={draft} onChange={event => setDraft(event.target.value)} />
    </div>;
  }
  return { BotCard };
});
import { ProjectBotsList } from './ProjectBotsList';
afterEach(() => { cleanup(); state.renders.mockClear(); state.collapse.clear(); });
const project = { id: 12, name: 'Проект' } as BotProject;
const tokens = [1, 2, 3, 4].map(id => ({ id, name: `Бот${id}` })) as BotToken[];

it('сворачивает только изменённую строку, сохраняя callback соседей и их локальный черновик', () => {
  state.statuses = tokens.map(token => ({ tokenId: token.id, status: 'stopped', instance: null }));
  const collapse = vi.fn();
  const view = render(<ProjectBotsList project={project} projectTokens={tokens} projectBotInfo={undefined} collapsedState={{}} onCollapseChange={collapse} />);
  fireEvent.change(view.getByLabelText('draft-2'), { target: { value: 'Сохраняемый черновик' } });
  const originalCallback = state.collapse.get(2);
  state.renders.mockClear();
  view.rerender(<ProjectBotsList project={project} projectTokens={tokens} projectBotInfo={undefined} collapsedState={{ 1: false }} onCollapseChange={collapse} />);
  expect(state.renders.mock.calls.map(([id]) => id)).toEqual([1]);
  expect(view.getByLabelText('draft-2')).toHaveValue('Сохраняемый черновик');
  expect(state.collapse.get(2)).toBe(originalCallback);
  originalCallback!(false);
  expect(collapse).toHaveBeenCalledExactlyOnceWith(2, false);
});

it('новый снимок статусов рендерит только бота с изменившимся running-флагом', () => {
  state.statuses = tokens.map(token => ({ tokenId: token.id, status: 'stopped', instance: null }));
  const props = { project, projectTokens: tokens, projectBotInfo: undefined };
  const view = render(<ProjectBotsList {...props} />);
  state.renders.mockClear();
  state.statuses = [{ tokenId: 1, status: 'running', instance: null }, ...state.statuses.slice(1)];
  view.rerender(<ProjectBotsList {...props} collapsedState={{}} />);
  expect(state.renders.mock.calls.map(([id]) => id)).toEqual([1]);
  expect(view.getByTestId('card-1')).toHaveAttribute('data-running', 'true');
});
