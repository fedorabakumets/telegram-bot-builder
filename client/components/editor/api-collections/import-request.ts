/** @fileoverview Подтверждение импорта исходного JSON с сохранением байтов выбранного файла. */
import type { CollectionMeta } from '@shared/api-collections/types';

/**
 * Отправляет подтверждённый файл в проект и возвращает его метаданные.
 * @param projectId - Проект назначения.
 * @param file - Тот же файл, из которого строился предпросмотр.
 * @param signal - Сигнал закрытия диалога.
 * @returns Метаданные сохранённой либо ранее добавленной коллекции.
 */
export async function saveCollection(projectId: number, file: File, signal: AbortSignal): Promise<CollectionMeta> {
  const response = await fetch(`/api/projects/${projectId}/api-collections`, {
    method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' },
    body: file, signal,
  });
  if (response.ok) return response.json();
  if (response.status === 401) throw new Error('Войдите в конструктор, чтобы добавить коллекцию.');
  if (response.status === 403) throw new Error('Нет доступа к добавлению коллекций в этот проект.');
  if (response.status === 404) throw new Error('Проект недоступен. Откройте его заново.');
  if (response.status === 413) throw new Error('Размер файла превышает разрешённый предел.');
  if (response.status === 422 || response.status === 400 || response.status === 415) {
    const data = await response.json().catch(() => null);
    if (typeof data?.code === 'string' && typeof data.message === 'string') {
      throw new Error(data.pointer ? `${data.message} (${data.pointer})` : data.message);
    }
    throw new Error('Сервер отклонил файл. Проверьте формат и версию OpenAPI.');
  }
  throw new Error('Не удалось сохранить коллекцию. Попробуйте ещё раз.');
}
