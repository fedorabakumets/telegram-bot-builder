/** @fileoverview Объединение серий live-событий без отмены текущих запросов и потери последнего обновления. */
import type { Query, QueryClient, QueryFilters } from '@tanstack/react-query';

/** Очередь обновлений одного независимого кэша. */
interface PendingInvalidation {
  /** Запросы, для которых пришло ещё не обработанное событие. */
  queries: Set<Query>;
  /** Таймер объединения короткой серии событий. */
  timer?: ReturnType<typeof setTimeout>;
  /** Отписка от завершений уже выполняющихся запросов. */
  unsubscribe?: () => void;
}
/** Отдельные клиенты не разделяют очередь и не удерживаются глобальной ссылкой. */
const pendingClients = new WeakMap<QueryClient, PendingInvalidation>();

/**
 * Перечитывает активные запросы один раз после серии событий или окончания предыдущей загрузки.
 * @param client - Клиент кэша.
 * @param pending - Очередь текущего клиента.
 * @returns Завершение запуска доступных запросов.
 */
function flush(client: QueryClient, pending: PendingInvalidation): void {
  pending.timer = undefined;
  for (const query of pending.queries) {
    if (!query.isActive() || client.getQueryCache().get(query.queryHash) !== query) {
      pending.queries.delete(query);
      continue;
    }
    /** Событие во время загрузки обрабатывается после её завершения, без отмены транспорта. */
    if (query.state.fetchStatus !== 'idle') continue;
    pending.queries.delete(query);
    void client.refetchQueries({ queryKey: query.queryKey, exact: true, type: 'active' }, { cancelRefetch: false });
  }
  if (pending.queries.size === 0) {
    pending.unsubscribe?.();
    if (pending.timer) clearTimeout(pending.timer);
    pendingClients.delete(client);
  }
}

/**
 * Планирует единственный проход очереди после короткого окна объединения событий.
 * @param client - Клиент кэша.
 * @param pending - Очередь обновлений.
 */
function schedule(client: QueryClient, pending: PendingInvalidation): void {
  if (pending.timer) return;
  pending.timer = setTimeout(() => flush(client, pending), 120);
}

/**
 * Сразу помечает совпавший кэш устаревшим и объединяет обновления активных запросов.
 * Неактивные запросы сохраняются до следующего открытия, текущие загрузки не отменяются.
 * @param client - Клиент кэша запросов.
 * @param filters - Область события, включая проект и токен при необходимости.
 * @returns Завершение постановки обновлений в очередь.
 */
export function invalidateLiveQueries(client: QueryClient, filters: QueryFilters): void {
  void client.invalidateQueries({ ...filters, refetchType: 'none' });
  const active = client.getQueryCache().findAll({ ...filters, type: 'active' });
  if (active.length === 0) return;
  let pending = pendingClients.get(client);
  if (!pending) {
    pending = { queries: new Set() };
    pendingClients.set(client, pending);
    const queue = pending;
    pending.unsubscribe = client.getQueryCache().subscribe(event => {
      if (!queue.queries.has(event.query)) return;
      if (event.type === 'removed') queue.queries.delete(event.query);
      if (event.type === 'removed' || event.query.state.fetchStatus === 'idle') schedule(client, queue);
    });
  }
  for (const query of active) pending.queries.add(query);
  schedule(client, pending);
}
