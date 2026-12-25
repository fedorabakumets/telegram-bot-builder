/** @fileoverview Проверка фонового обслуживания кэша в краткоживущих процессах Node.js. */
import assert from 'node:assert/strict';
import { test } from 'node:test';

test('таймер очистки кэша запускается, но не удерживает завершившийся процесс', async context => {
  const intervals = context.mock.method(globalThis, 'setInterval');
  await import('./db-cache');
  const cleanup = intervals.mock.calls.find(call => call.arguments[1] === 5 * 60 * 1000);
  assert.ok(cleanup, 'Регулярная очистка просроченных данных должна оставаться включённой');
  const timer = cleanup.result as NodeJS.Timeout;
  context.after(() => clearInterval(timer));
  assert.equal(timer.hasRef(), false);
});
