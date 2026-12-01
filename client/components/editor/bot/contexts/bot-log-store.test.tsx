/** @fileoverview Регрессии изоляции ключей, совместимости API и порядка очистки живого потока. */
import { act, renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { createBotLogStore, type BotLogEntry } from './bot-log-store';
import { BotLogsProvider, useBotLogActions } from './bot-logs-context';
import { useTerminalLines } from '../../terminal/useTerminalLines';

/** Создаёт независимую строку с заданным временем. */
const line = (id: string, time = 1000): BotLogEntry => ({ id, content: id, type: 'stdout', timestamp: new Date(time) });

describe('адресные подписки логов', () => {
  it('не рендерит терминал при ста чужих отдельных событиях и переключает ключ', () => {
    let renders = 0;
    const view = renderHook(({ logKey }) => {
      renders++;
      return { actions: useBotLogActions(), lines: useTerminalLines(logKey, false).lines };
    }, { initialProps: { logKey: '12-8' }, wrapper: BotLogsProvider });
    const actions = view.result.current.actions, initial = renders, empty = view.result.current.lines;
    for (let i = 0; i < 100; i++) act(() => actions.addLog('99-1', line(String(i), i * 1000)));
    expect(renders).toBe(initial);
    expect(view.result.current.lines).toBe(empty);
    act(() => actions.addLog('12-8', line('mine')));
    expect(view.result.current.lines.map(row => row.id)).toEqual(['mine']);
    view.rerender({ logKey: '99-1' });
    expect(view.result.current.lines).toHaveLength(100);
    expect(view.result.current.actions).toBe(actions);
  });

  it('не публикует дубликаты транспорта и семантически равные HTTP-снимки', () => {
    const store = createBotLogStore(), notify = vi.fn();
    store.subscribeKey('a', notify);
    store.actions.addLog('a', line('1'));
    const snapshot = store.getLogs('a');
    store.actions.addLog('a', line('1'));
    store.actions.hydrateLogs('a', [line('1')]);
    store.actions.replaceLaunchLogs('a', [line('1')], 2000);
    expect(notify).toHaveBeenCalledTimes(1);
    expect(store.getLogs('a')).toBe(snapshot);
    store.actions.replaceLaunchLogs('a', [{ ...line('1'), content: 'changed' }], 2000);
    expect(notify).toHaveBeenCalledTimes(2);
  });

  it('применяет add/clear/replace в порядке вызовов и сохраняет пришедшие во время HTTP строки', () => {
    const store = createBotLogStore();
    store.actions.addLog('a', line('old'));
    store.actions.clearLogs('a');
    store.actions.addLog('a', line('live', 3000));
    store.actions.replaceLaunchLogs('a', [line('db', 2000)], 2500);
    expect(store.getLogs('a').map(row => row.id)).toEqual(['db', 'live']);
    store.actions.clearLogs('a');
    const empty = store.getLogs('a'), notify = vi.fn();
    store.subscribeKey('a', notify); store.actions.clearLogs('a');
    expect(notify).not.toHaveBeenCalled(); expect(store.getLogs('a')).toBe(empty);
  });

  it('сохраняет сортировку, лимит и удаление адресного слушателя', () => {
    const store = createBotLogStore(), notify = vi.fn(), off = store.subscribeKey('a', notify);
    store.actions.hydrateLogs('a', Array.from({ length: 1002 }, (_, i) => line(String(i), i)));
    expect(store.getLogs('a')).toHaveLength(1000);
    expect(store.getLogs('a')[0].id).toBe('2');
    off(); store.actions.addLog('a', line('late', 0));
    expect(store.getLogs('a')[0].id).toBe('late');
    expect(store.getLogs('a')).toHaveLength(1000);
    expect(notify).toHaveBeenCalledTimes(1);
  });
});
