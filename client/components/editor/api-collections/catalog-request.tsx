/** @fileoverview Чтение коллекций с отменой и сообщениями об ошибках загрузки. */
import { useQuery } from '@tanstack/react-query';
import { Button } from '@/components/ui/button';
import { HttpResponseError } from '@/lib/http-response-error';
import { apiRequest } from '@/queryClient';

/**
 * Возвращает адрес каталога или отдельной коллекции в рамках проекта.
 * @param projectId - Идентификатор проекта.
 * @param collectionId - Идентификатор коллекции для чтения её состава.
 * @returns Относительный адрес ресурса.
 */
export function collectionUrl(projectId: number, collectionId?: string) {
  const base = `/api/projects/${projectId}/api-collections`;
  return collectionId ? `${base}/${encodeURIComponent(collectionId)}` : base;
}

/**
 * Читает ресурс по собственному ключу и отменяет запрос при закрытии экрана.
 * @param url - Адрес списка или отдельной коллекции.
 * @returns Состояние чтения указанного ресурса.
 */
export function useCatalogQuery<T>(url: string) {
  return useQuery<T>({
    queryKey: [url],
    queryFn: ({ signal }) => apiRequest('GET', url, undefined, { signal }),
    staleTime: 0,
    gcTime: 0,
  });
}

/** Свойства сообщения об отказе чтения. */
interface CatalogReadErrorProps {
  /** Ошибка запроса. */
  error: Error;
  /** Повторяет чтение текущего ресурса. */
  retry: () => void;
  /** Ошибка относится к конкретной операции внутри коллекции. */
  operation?: boolean;
}

/**
 * Показывает разные причины отказа в доступе и временной ошибки сети.
 * @param props - Ошибка и действие повтора.
 * @returns Сообщение с кнопкой повтора.
 */
export function CatalogReadError({ error, retry, operation }: CatalogReadErrorProps) {
  const status = error instanceof HttpResponseError ? error.status : null;
  const message = status === 401 ? 'Для доступа к коллекциям войдите в аккаунт.'
    : status === 403 ? 'Нет доступа к коллекциям этого проекта.'
    : status === 404 ? (operation ? 'Операция в коллекции не найдена.' : 'Коллекция в этом проекте не найдена.')
    : operation ? 'Не удалось загрузить поля операции.' : 'Не удалось загрузить данные коллекций.';
  return <div className="space-y-3"><p role="alert">{message}</p>
    <Button type="button" variant="outline" onClick={retry}>Повторить</Button>
  </div>;
}
