/** @fileoverview Регрессия секундного ререндера всей панели из-за отображения времени работы. */
import { act, cleanup, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { BotElapsedProvider, useBotElapsedSeconds } from './bot-elapsed-context';
import type { BotStatusResponse } from '../bot-types';

afterEach(() => { cleanup(); vi.useRealTimers(); });

it('обновляет время, не перерисовывая владельца панели и соседний холст', () => {
  vi.useFakeTimers(); vi.setSystemTime(100000);
  let ownerRenders = 0;
  let canvasRenders = 0;
  const starts = { current: { 8: 80000 } };
  const statuses: BotStatusResponse[] = [{ tokenId: 8, status: 'running', instance: {
    id: 1, projectId: 12, tokenId: 8, token: '', status: 'running', startedAt: new Date(90000),
  } }];
  /** Имитирует холст, которому секундный счётчик не нужен. */
  function Canvas() { canvasRenders++; return <span>Холст</span>; }
  /** Отображает время выбранного бота. */
  function Timer() {
    const elapsed = useBotElapsedSeconds();
    return <output data-testid="uptime">{elapsed[8] ?? 0}</output>;
  }
  /** Владеет данными управления, как компонент BotControl. */
  function Owner() {
    ownerRenders++;
    return <BotElapsedProvider statuses={statuses} localStartTimesRef={starts}><Canvas /><Timer /></BotElapsedProvider>;
  }
  render(<Owner />);
  act(() => vi.advanceTimersByTime(3000));
  expect(screen.getByTestId('uptime').textContent).toBe('13');
  expect(ownerRenders).toBe(1);
  expect(canvasRenders).toBe(1);
});

it('удаляет остановленный локальный таймер без изменения общих данных управления', () => {
  vi.useFakeTimers(); vi.setSystemTime(100000);
  const starts: { /** Моменты локальных запусков. */ current: Record<number, number> } = { current: { 8: 90000 } };
  /** Показывает только отслеживаемую длительность. */
  function Timer() { return <output data-testid="stopped">{useBotElapsedSeconds()[8] ?? 'остановлен'}</output>; }
  render(<BotElapsedProvider statuses={[]} localStartTimesRef={starts}><Timer /></BotElapsedProvider>);
  act(() => vi.advanceTimersByTime(1000));
  expect(screen.getByTestId('stopped').textContent).toBe('11');
  delete starts.current[8];
  act(() => vi.advanceTimersByTime(1000));
  expect(screen.getByTestId('stopped').textContent).toBe('остановлен');
});
