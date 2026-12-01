/** @fileoverview Настоящий TanStack polling не отменяет долгий status-fetch с сохранёнными данными. */
import { QueryClient, QueryObserver } from '@tanstack/react-query';
import { afterEach, expect, it, vi } from 'vitest';
import { botStatusRefetchInterval } from './bot-query-load-state';

afterEach(() => vi.useRealTimers());

it('пятнадцатисекундные таймеры сохраняют один незавершённый запрос45секунд, затем продолжают polling', async () => {
  vi.useFakeTimers(); vi.setSystemTime(100000);
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const aborts = vi.fn(); let complete!: (value: number) => void;
  const request = vi.fn(({ signal }: { /** Сигнал текущего настоящего Query.fetch. */ signal: AbortSignal }) => {
    signal.addEventListener('abort', aborts, { once: true });
    return new Promise<number>(resolve => { complete = resolve; });
  });
  const observer = new QueryObserver(client, { queryKey: ['slow-project-status'], queryFn: request,
    initialData: 1, staleTime: Infinity, refetchInterval: botStatusRefetchInterval, refetchIntervalInBackground: true });
  const unsubscribe = observer.subscribe(() => {});
  try {
    const pending = observer.refetch({ cancelRefetch: false });
    expect(request).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(45000);
    expect(request).toHaveBeenCalledTimes(1);
    expect(aborts).not.toHaveBeenCalled();
    expect(observer.getCurrentResult().fetchStatus).toBe('fetching');
    complete(2);
    await pending;
    expect(observer.getCurrentResult().data).toBe(2);
    await vi.advanceTimersByTimeAsync(15000);
    expect(request).toHaveBeenCalledTimes(2);
    expect(aborts).not.toHaveBeenCalled();
  } finally { unsubscribe(); client.clear(); }
});
