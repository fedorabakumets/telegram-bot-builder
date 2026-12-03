/** @fileoverview Сохранение выбора видимых полей операции с обновлением справки в текущем проекте. */
import { useCallback, useLayoutEffect, useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import type { CollectionMeta, OperationTemplate, VisibleOperationField } from '@shared/api-collections/types';
import { apiRequest } from '@/queryClient';
import { HttpResponseError } from '@/lib/http-response-error';
import { collectionSessionSignal } from '@/utils/collection-session-cache';
import { collectionUrl } from './catalog-request';
import { operationResourceUrl } from './use-operation-guide';

/**
 * Отправляет единую настройку и обновляет как прямой, так и восстановленный по названию кэш операции.
 * @param projectId - Текущий проект.
 * @param collection - Коллекция, открытая в управлении.
 * @param operation - Выбранный метод и путь.
 * @returns Состояние отправки и действие сохранения.
 */
export function useVisibleFieldsSave(projectId: number, collection: CollectionMeta, operation: OperationTemplate) {
  const cache = useQueryClient();
  const url = operationResourceUrl(projectId, collection.id, operation);
  const projectUrl = collectionUrl(projectId);
  const { title } = collection;
  const { method, path } = operation;
  const [status, setStatus] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');
  const [message, setMessage] = useState('');
  const active = useRef<AbortController | null>(null);
  useLayoutEffect(() => () => {
    if (!active.current) return;
    active.current.abort();
    active.current = null;
    void cache.invalidateQueries({ queryKey: [url], exact: true, refetchType: 'none' });
    void cache.invalidateQueries({ queryKey: [projectUrl, 'operation-guide-by-title', title, method, path], refetchType: 'none' });
  }, [cache, url, projectUrl, title, method, path]);

  /** Сохраняет список одним PUT; повторное нажатие во время запроса игнорируется. */
  async function save(fields: VisibleOperationField[]) {
    if (active.current) return false;
    const request = new AbortController();
    active.current = request;
    const session = collectionSessionSignal(cache);
    const cancel = () => request.abort();
    session.addEventListener('abort', cancel, { once: true });
    setStatus('saving');
    try {
      const params = new URLSearchParams({ method: operation.method, path: operation.path });
      const endpoint = `${collectionUrl(projectId, collection.id)}/operation/visible-fields?${params}`;
      const updated: OperationTemplate = await apiRequest('PUT', endpoint, { fields }, { signal: request.signal });
      request.signal.throwIfAborted();
      const legacy = { queryKey: [projectUrl, 'operation-guide-by-title', title, method, path] };
      await Promise.all([cache.cancelQueries({ queryKey: [url], exact: true }), cache.cancelQueries(legacy)]);
      request.signal.throwIfAborted();
      cache.setQueryData([url], updated);
      void cache.invalidateQueries(legacy);
      setStatus('saved');
      return true;
    } catch (error) {
      if (!request.signal.aborted) {
        setMessage(error instanceof HttpResponseError ? error.message : 'Не удалось сохранить выбор. Повторите попытку.');
        setStatus('error');
      }
      return false;
    } finally {
      session.removeEventListener('abort', cancel);
      if (active.current === request) active.current = null;
    }
  }
  const resetStatus = useCallback(() => setStatus('idle'), []);
  return { status, message, save, resetStatus };
}
