/** @fileoverview Проверки общего сетевого бюджета, отмены ожидания и освобождения слотов после ошибок. */
import { expect, it, vi } from 'vitest';
import { createBotQueryScheduler } from './bot-query-scheduler';

/** Пропускает завершение текущих promise-цепочек ограничителя. */
async function settle(): Promise<void> { for (let index = 0; index < 8; index++) await Promise.resolve(); }

it('ограничивает одновременность разных потребителей и запускает все ожидающие запросы', async () => {
  const schedule = createBotQueryScheduler(2);
  const releases: (() => void)[] = [];
  let active = 0; let peak = 0;
  const jobs = Array.from({ length: 7 }, (_, id) => schedule(async () => {
    active++; peak = Math.max(peak, active);
    await new Promise<void>(resolve => releases.push(resolve)); active--; return id;
  }));
  await settle(); expect(releases).toHaveLength(2);
  for (let index = 0; index < 7; index++) { releases[index](); await settle(); }
  expect(await Promise.all(jobs)).toEqual([0, 1, 2, 3, 4, 5, 6]);
  expect(peak).toBe(2);
});

it('отменяет ожидающий запрос без fetch и освобождает очередь после ошибки выполняемого', async () => {
  const schedule = createBotQueryScheduler(1);
  let fail!: (reason: Error) => void;
  const first = schedule(() => new Promise<never>((_resolve, reject) => { fail = reject; }));
  const failure = expect(first).rejects.toThrow('Ошибка сети');
  const controller = new AbortController(); const cancelledFetch = vi.fn();
  const cancelled = schedule(cancelledFetch, controller.signal);
  const cancellation = expect(cancelled).rejects.toMatchObject({ name: 'AbortError' });
  const next = schedule(async () => 'Следующий');
  controller.abort(); await cancellation;
  await settle(); fail(new Error('Ошибка сети')); await failure;
  expect(await next).toBe('Следующий'); expect(cancelledFetch).not.toHaveBeenCalled();
});

it('не вызывает уже отменённое чтение', async () => {
  const controller = new AbortController(); controller.abort(); const request = vi.fn();
  await expect(createBotQueryScheduler(4)(request, controller.signal)).rejects.toMatchObject({ name: 'AbortError' });
  expect(request).not.toHaveBeenCalled();
});
