/** @fileoverview Проверки изоляции подписчиков команд от потока логов всех ботов. */
import { act, render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { BotLogsProvider, useBotLogActions, useBotLogs } from './bot-logs-context';

describe('поток логов ботов', () => {
  it('обновляет читателя, не перерисовывая подписчика команд редактора', () => {
    let actions: ReturnType<typeof useBotLogActions>;
    let writerRenders = 0;
    /** Получает только команды, как глобальная подписка редактора. */
    function Writer() { actions = useBotLogActions(); writerRenders++; return null; }
    /** Показывает актуальные строки выбранного терминала. */
    function Reader() {
      const { getLogs } = useBotLogs();
      return <output data-testid="lines">{getLogs('12-8').map(line => line.id).join(',')}</output>;
    }
    render(<BotLogsProvider><Writer /><Reader /></BotLogsProvider>);
    const rendersBefore = writerRenders;
    act(() => {
      actions!.addLog('12-8', { id: 'later', content: 'Вторая', type: 'stdout', timestamp: new Date(2000) });
      actions!.addLog('12-8', { id: 'earlier', content: 'Первая', type: 'stdout', timestamp: new Date(1000) });
    });
    expect(screen.getByTestId('lines').textContent).toBe('earlier,later');
    expect(writerRenders).toBe(rendersBefore);
    act(() => actions!.addLog('99-1', { id: 'other', content: 'Другой бот', type: 'stdout', timestamp: new Date() }));
    expect(writerRenders).toBe(rendersBefore);
    expect(screen.getByTestId('lines').textContent).toBe('earlier,later');
  });
});
