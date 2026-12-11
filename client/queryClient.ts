/** @fileoverview Общий клиент API с отменяемыми чтениями и ограниченными повторами временных отказов. */
import { QueryClient, type QueryFunction } from "@tanstack/react-query";
import { throwIfResNotOk } from './lib/http-response-error';
import { queryRetryDelay, shouldRetryQuery } from './lib/query-retry-policy';
import { watchCollectionSession } from './utils/collection-session-cache';

/**
 * Выполняет явный запрос API без автоматического повтора мутации.
 * @param method - Метод HTTP.
 * @param url - Адрес API.
 * @param data - Необязательное тело JSON.
 * @param options - Необязательный сигнал отмены чтения или явного запроса.
 * @returns Разобранный ответ API.
 */
export async function apiRequest(
  method: string,
  url: string,
  data?: unknown | undefined,
  options?: Pick<RequestInit, 'signal'>,
): Promise<any> {
  const res = await fetch(url, {
    method,
    headers: data ? { "Content-Type": "application/json" } : {},
    body: data ? JSON.stringify(data) : null,
    credentials: "include",
    ...(options ? { signal: options.signal } : {}),
  });

  await throwIfResNotOk(res);
  return await res.json();
}

/** Выбор между пустым результатом и исключением при HTTP 401. */
type UnauthorizedBehavior = "returnNull" | "throw";
/**
 * Создаёт чтение, передающее отмену React Query транспорту fetch.
 * @param options - Поведение при отсутствии авторизации.
 * @returns Функция загрузки данных для кэша.
 */
export const getQueryFn: <T>(options: {
  /** Поведение при HTTP 401. */
  on401: UnauthorizedBehavior;
}) => QueryFunction<T> =
  ({ on401: unauthorizedBehavior }) =>
  async ({ queryKey, signal }) => {
    const res = await fetch(queryKey[0] as string, {
      credentials: "include",
      signal,
    });

    if (unauthorizedBehavior === "returnNull" && res.status === 401) {
      return null;
    }

    await throwIfResNotOk(res);
    return await res.json();
  };

/** Общий кэш приложения; повторы применяются только к чтениям. */
export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      queryFn: getQueryFn({ on401: "throw" }),
      refetchInterval: false,
      refetchOnWindowFocus: false,
      staleTime: (query) => {
        // Сценарии и проекты имеют короче время жизни кеша для динамичности
        const key = query.queryKey[0];
        if (typeof key === 'string' && (key.includes('/api/templates') || key.includes('/api/projects'))) {
          return 1 * 60 * 1000; // 1 минута для сценариев и проектов
        }
        return 10 * 60 * 1000; // 10 минут для остального
      },
      gcTime: 30 * 60 * 1000, // 30 минут в garbage collection
      retry: shouldRetryQuery,
      retryDelay: queryRetryDelay,
    },
    mutations: {
      retry: false,
    },
  },
});

/** Одной подписки достаточно и для входа в этой вкладке, и для обновления пользователя по storage. */
watchCollectionSession(queryClient);
