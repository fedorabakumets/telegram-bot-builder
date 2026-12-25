/** @fileoverview Проверка жизненного цикла таймера мониторинга базы данных. */
import { expect, it, vi } from 'vitest';

vi.mock('./db', () => ({ db: {}, pool: {} }));

it('мониторинг работает до остановки сервиса, но не удерживает процесс после завершения задач', async () => {
  const timers = vi.spyOn(globalThis, 'setInterval');
  const { dbManager } = await import('./db-utils');
  try {
    const index = timers.mock.calls.findIndex(args => args[1] === 30_000);
    expect(index).toBeGreaterThanOrEqual(0);
    const timer = timers.mock.results[index].value as NodeJS.Timeout;
    expect(timer.hasRef()).toBe(false);
    dbManager.startHealthMonitoring(15000);
    expect(timers.mock.calls.at(-1)?.[1]).toBe(15000);
    const restarted = timers.mock.results.at(-1)?.value as NodeJS.Timeout;
    expect(restarted.hasRef()).toBe(false);
  } finally {
    dbManager.stopHealthMonitoring();
    timers.mockRestore();
  }
});
