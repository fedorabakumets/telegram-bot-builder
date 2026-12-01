/** @fileoverview Обновление оболочек запросов не меняет контекст, а редактирование сохраняет актуальный черновик. */
import { fireEvent, cleanup, render } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { afterEach, expect, it, vi } from 'vitest';
const state = vi.hoisted(() => ({ reads: vi.fn(), save: vi.fn(), mutate: vi.fn(), refetch: vi.fn(), statuses: [], projects: [], tokens: [], flat: [],
  startPending: false }));
vi.mock('./hooks/use-bot-queries', () => ({ useBotQueries: () => ({ projects: state.projects, projectsLoading: false, allTokens: state.tokens,
  allTokensFlat: state.flat, allBotStatuses: state.statuses, allBotInfos: [undefined], refetchStatuses: state.refetch }) }));
vi.mock('./hooks/use-bot-project-events', () => ({ useBotProjectEvents: () => {} }));
vi.mock('./hooks/use-bot-mutations', () => ({ useBotMutations: () => ({
  startBotMutation: { isPending: state.startPending, mutate: state.mutate }, stopBotMutation: { isPending: false, mutate: state.mutate },
  deleteBotMutation: { isPending: false, mutate: state.mutate, mutateAsync: state.mutate }, restartAllBotsMutation: { isPending: false, mutate: state.mutate },
  startOfflineAllMutation: { isPending: false, mutate: state.mutate }, createBotMutation: { isPending: false, mutate: state.mutate },
  parseBotInfoMutation: { mutate: state.mutate }, updateBotInfoMutation: { mutate: state.save }, attachExistingTokenMutation: { mutate: state.mutate }, isParsingBot: false,
}) }));
vi.mock('./profile/BotProfileSheet', () => ({ BotProfileSheet: () => null }));
vi.mock('./panel/BotControlPanel', async () => {
  const { memo } = await import('react');
  const { useBotControl } = await import('./bot-control-context');
  /** Изолированный читатель реагирует на реальное изменение контекста, а не JSX-оболочки панели. */
  const Consumer = memo(() => {
    const value = useBotControl(); state.reads(value);
    return <><button onClick={() => value.handleStartEdit(7, 'name', 'Старое')}>Изменить</button>
      <input aria-label="Черновик" value={value.editValue} onChange={event => value.setEditValue(event.target.value)} />
      <button onClick={value.handleSaveEdit}>Сохранить</button><button onClick={value.handleCancelEdit}>Отменить</button></>;
  });
  return { BotControlPanel: () => <Consumer /> };
});
import { BotControl } from './bot-control';
afterEach(() => { cleanup(); state.reads.mockClear(); state.save.mockClear(); state.mutate.mockClear(); state.startPending = false; });

/** Монтирует настоящие провайдер и обработчики без сетевых запросов и тяжёлого содержимого карточек. */
function fixture() {
  const client = new QueryClient();
  const content = (name: string) => <QueryClientProvider client={client}><BotControl projectId={12} projectName={name} /></QueryClientProvider>;
  const view = render(content('Первое'));
  return { ...view, update: () => view.rerender(content('Новое имя оболочки')) };
}
it('не распространяет прежний снимок при новых оболочках мутаций и массива профилей', () => {
  const view = fixture();
  const initial = state.reads.mock.lastCall?.[0]; const count = state.reads.mock.calls.length;
  view.update();
  expect(state.reads).toHaveBeenCalledTimes(count);
  state.startPending = true;
  view.update();
  expect(state.reads.mock.lastCall?.[0]).not.toBe(initial);
  expect(state.reads.mock.lastCall?.[0].startBotMutation.isPending).toBe(true);
});
it('сохраняет последние значения редактирования после обновления родителя и позволяет отменить черновик', () => {
  const view = fixture();
  fireEvent.click(view.getByText('Изменить'));
  fireEvent.change(view.getByLabelText('Черновик'), { target: { value: ' Новое имя ' } });
  view.update(); fireEvent.click(view.getByText('Сохранить'));
  expect(state.save).toHaveBeenCalledExactlyOnceWith({ tokenId: 7, field: 'name', value: 'Новое имя' });
  fireEvent.click(view.getByText('Изменить')); fireEvent.click(view.getByText('Отменить'));
  expect(view.getByLabelText('Черновик')).toHaveValue('');
});
