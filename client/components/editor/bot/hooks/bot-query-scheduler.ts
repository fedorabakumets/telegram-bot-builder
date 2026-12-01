/** @fileoverview Общий ограничитель параллельных чтений ботов, сохраняющий отмену запросов React Query. */
/** Запрос, ожидающий свободного сетевого слота. */
interface Pending {
  /** Запускает чтение после получения слота. */ start: () => void;
}
/**
 * Создаёт общую очередь без запуска отменённых запросов и без ограничения числа доступных терминалов.
 * @param limit - Максимальное число одновременно выполняемых чтений.
 * @returns Выполнение произвольного чтения с сохранением результата и отмены ожидания.
 */
export function createBotQueryScheduler(limit: number) {
  if (!Number.isInteger(limit) || limit < 1) throw new Error('Предел запросов должен быть положительным целым');
  let active = 0;
  const pending: Pending[] = [];
  /** Занимает освободившиеся слоты в порядке поступления запросов. */
  const drain = () => { while (active < limit && pending.length) pending.shift()!.start(); };
  return <T>(task: () => Promise<T>, signal?: AbortSignal): Promise<T> => new Promise((resolve, reject) => {
    /** Отменённый в очереди запрос не вызывает fetch и не занимает слот. */
    const abort = () => {
      const index = pending.indexOf(entry);
      if (index >= 0) pending.splice(index, 1);
      signal?.removeEventListener('abort', abort);
      reject(new DOMException('Запрос отменён', 'AbortError'));
    };
    const entry: Pending = { start: () => {
      signal?.removeEventListener('abort', abort);
      if (signal?.aborted) { abort(); return; }
      active++;
      Promise.resolve().then(task).then(resolve, reject).finally(() => { active--; drain(); });
    } };
    if (signal?.aborted) { abort(); return; }
    signal?.addEventListener('abort', abort, { once: true });
    pending.push(entry); drain();
  });
}
/** Токены и runtime-статусы всех наблюдателей делят четыре слота независимо от Telegram. */
export const scheduleBotQuery = createBotQueryScheduler(4);
/** Медленные getMe занимают не более двух отдельных слотов и не задерживают runtime; общий максимум равен шести. */
export const scheduleBotInfoQuery = createBotQueryScheduler(2);
