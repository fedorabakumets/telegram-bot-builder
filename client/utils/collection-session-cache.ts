/** @fileoverview Смена владельца кэша API-коллекций при изменении серверной сессии редактора. */
import type { Query, QueryClient } from '@tanstack/react-query';
import type { TelegramUser } from '@/types/telegram-user';
import { AUTH_ME_QUERY_KEY } from '@/components/editor/header/hooks/use-auth-me-query';

/** Сигнал текущей сессии для чтений коллекций вне React Query. */
const sessions = new WeakMap<QueryClient, AbortController>();

/**
 * Позволяет кнопке добавления отменить ещё не завершённое чтение при смене аккаунта.
 * @param cache - Кэш экземпляра редактора.
 * @returns Сигнал, действующий до смены пользователя в этой вкладке.
 */
export function collectionSessionSignal(cache: QueryClient): AbortSignal {
  let controller = sessions.get(cache);
  if (!controller) {
    controller = new AbortController();
    sessions.set(cache, controller);
  }
  return controller.signal;
}

/**
 * Охватывает списки, детали, конкретную операцию и подбор операции по названию коллекции.
 * @param query - Запись управляемого кэша.
 * @returns Принадлежность к проектным ресурсам API-коллекций.
 */
function isCollectionQuery(query: Query): boolean {
  const [url] = query.queryKey;
  return typeof url === 'string' && /^\/api\/projects\/\d+\/api-collections(?:$|[/?])/.test(url);
}

/**
 * Синхронно отбрасывает сведения старого владельца при входе, выходе или событии из соседней вкладки.
 * @param cache - Общий клиент запросов редактора.
 * @returns Снятие подписки при завершении работы экземпляра.
 */
export function watchCollectionSession(cache: QueryClient) {
  let owner = cache.getQueryData<TelegramUser | null>(AUTH_ME_QUERY_KEY)?.id ?? null;
  return cache.getQueryCache().subscribe(event => {
    if (event.type !== 'updated' || event.action.type !== 'success'
      || event.query.queryKey[0] !== AUTH_ME_QUERY_KEY[0]) return;
    const next = cache.getQueryData<TelegramUser | null>(AUTH_ME_QUERY_KEY)?.id ?? null;
    if (next === owner) return;
    owner = next;
    const previous = sessions.get(cache);
    sessions.delete(cache);
    previous?.abort();
    cache.removeQueries({ predicate: query => isCollectionQuery(query) && query.getObserversCount() === 0 });
    // Сброс уведомляет также отключённых подписчиков, заново читаются лишь доступные активные запросы.
    void cache.resetQueries({ predicate: isCollectionQuery });
  });
}
