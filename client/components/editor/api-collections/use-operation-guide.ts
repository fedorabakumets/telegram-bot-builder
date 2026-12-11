/** @fileoverview Справка OpenAPI для HTTP-ноды с восстановлением связи после переноса между проектами. */
import { useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query';
import type { CollectionMeta, OperationTemplate } from '@shared/api-collections/types';
import type { Node } from '@shared/schema';
import { apiRequest } from '@/queryClient';
import { HttpResponseError } from '@/lib/http-response-error';
import { collectionUrl } from './catalog-request';

/** У коллекции неизменяемая спецификация; сведения используются повторно при редактировании нод. */
const freshness = 60_000;
/** Снимок привязки, сохранённый вместе с графом. */
type OperationSource = NonNullable<Node['data']['httpCollectionOperation']>;

/** Формирует общий ключ HTTP-кэша палитры и редактора свойств. */
export function operationResourceUrl(projectId: number, collectionId: string, operation: Pick<OperationTemplate, 'method' | 'path'>) {
  const query = new URLSearchParams({ method: operation.method, path: operation.path });
  return `${collectionUrl(projectId, collectionId)}/operation?${query}`;
}

/**
 * Находит единственную операцию в одноимённых коллекциях; при неоднозначности оставляет ручной режим.
 * @param urls - Ресурсы текущего проекта с точным названием, методом и путём операции.
 * @param cache - Общий кэш ресурсов редактора.
 * @param signal - Отмена при уходе с операции или проекта.
 * @returns Описание операции либо отсутствие единственного совпадения.
 */
async function findMatchingGuide(urls: string[], cache: QueryClient, signal: AbortSignal) {
  let match: OperationTemplate | null = null;
  for (const url of urls) {
    const stored = cache.getQueryState<OperationTemplate>([url]);
    try {
      const recent = stored?.status === 'success' && !stored.isInvalidated && stored.data && Date.now() - stored.dataUpdatedAt < freshness;
      const candidate: OperationTemplate = recent ? stored.data! : await apiRequest('GET', url, undefined, { signal });
      signal.throwIfAborted();
      if (!recent) cache.setQueryData([url], candidate);
      if (match) return null;
      match = candidate;
    } catch (error) {
      if (!(error instanceof HttpResponseError && error.status === 404)) throw error;
    }
  }
  return match;
}

/**
 * Читает только метаданные операции. При старом снимке или утраченном идентификаторе ищет ресурс в этом проекте.
 * @param projectId - Проект открытой панели.
 * @param source - Привязка выбранной ноды либо отсутствие коллекции.
 * @returns Метаданные полей и признак недоступной справки для панели.
 */
export function useOperationGuide(projectId?: number, source?: OperationSource) {
  const cache = useQueryClient();
  const enabled = !!(projectId && source);
  const base = projectId ? collectionUrl(projectId) : '';
  const url = projectId && source?.collectionId ? operationResourceUrl(projectId, source.collectionId, source) : '';
  const direct = useQuery<OperationTemplate>({
    queryKey: [url || 'operation-guide-disabled'], enabled: !!url,
    queryFn: ({ signal }) => apiRequest('GET', url, undefined, { signal }), staleTime: freshness, retry: false,
  });
  const absent = direct.error instanceof HttpResponseError && direct.error.status === 404;
  const lookup = enabled && (!url || absent);
  const list = useQuery<{ /** Коллекции только текущего проекта. */ items: CollectionMeta[] }>({
    queryKey: [base || 'operation-collections-disabled'], enabled: lookup,
    queryFn: ({ signal }) => apiRequest('GET', base, undefined, { signal }), staleTime: freshness, retry: false,
  });
  const urls = lookup && !list.isError && projectId && source ? (list.data?.items ?? [])
    .filter(item => item.title === source.collectionTitle && item.id !== source.collectionId)
    .map(item => operationResourceUrl(projectId, item.id, source)) : [];
  const fallback = useQuery({
    queryKey: [base, 'operation-guide-by-title', source?.collectionTitle, source?.method, source?.path, urls],
    enabled: lookup && urls.length > 0,
    queryFn: ({ signal }) => findMatchingGuide(urls, cache, signal), staleTime: freshness, retry: false,
  });
  const guide = lookup ? (!list.isError && !fallback.isError ? fallback.data : undefined) : (direct.isError ? undefined : direct.data);
  const unavailable = enabled && !guide && (lookup
    ? list.isError || (list.isSuccess && (!urls.length || fallback.isError || fallback.isSuccess))
    : direct.isError);
  return { guide, unavailable };
}
