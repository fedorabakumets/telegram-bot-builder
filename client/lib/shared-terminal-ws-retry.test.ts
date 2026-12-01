/** @fileoverview Проверка границ случайной задержки и ограничения повторных попыток сокета. */
import { afterEach, expect, it, vi } from 'vitest';
import { createSharedTerminalWsRetry } from './shared-terminal-ws-retry';

afterEach(() => { vi.clearAllTimers(); vi.useRealTimers(); vi.restoreAllMocks(); });

it('ограничивает экспоненту тридцатью секундами и не добавляет второй таймер', async () => {
  vi.useFakeTimers(); vi.spyOn(Math, 'random').mockReturnValue(1);
  const retry = createSharedTerminalWsRetry();
  const connect = vi.fn();
  for (const delay of [3000, 6000, 12000, 24000, 30000, 30000]) {
    const calls = connect.mock.calls.length;
    retry.schedule(connect); retry.schedule(connect);
    await vi.advanceTimersByTimeAsync(delay - 1);
    expect(connect).toHaveBeenCalledTimes(calls);
    await vi.advanceTimersByTimeAsync(1);
    expect(connect).toHaveBeenCalledTimes(calls + 1);
    expect(retry.pending).toBe(false);
  }
});

it('случайный разброс не допускает немедленных повторных попыток', async () => {
  vi.useFakeTimers(); vi.spyOn(Math, 'random').mockReturnValue(0);
  const retry = createSharedTerminalWsRetry();
  const connect = vi.fn();
  retry.schedule(connect);
  await vi.advanceTimersByTimeAsync(1499);
  expect(connect).not.toHaveBeenCalled();
  await vi.advanceTimersByTimeAsync(1);
  expect(connect).toHaveBeenCalledTimes(1);
});
