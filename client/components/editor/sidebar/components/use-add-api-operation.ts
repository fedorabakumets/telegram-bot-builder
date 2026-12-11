/** @fileoverview Загрузка шаблона операции и передача его штатной команде добавления ноды. */
import { useLayoutEffect, useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import type { CollectionMeta, CollectionOperation, OperationTemplate } from '@shared/api-collections/types';
import type { Node } from '@shared/schema';
import { buildCollectionComponent, operationTemplateWarnings } from '@/components/editor/api-collections/operation-template';
import { operationResourceUrl } from '@/components/editor/api-collections/use-operation-guide';
import { toast } from '@/hooks/use-toast';
import { apiRequest } from '@/queryClient';
import { collectionSessionSignal } from '@/utils/collection-session-cache';
import type { ApiCollectionsEntryProps } from './api-collections-entry';

/** Контекст открытой коллекции и её целевого листа. */
export interface PaletteApiOperationProps extends ApiCollectionsEntryProps {
  /** Метаданные сохранённой коллекции. */
  collection: CollectionMeta;
}

/**
 * Читает безопасный шаблон по нажатию плюса и отменяет устаревшие действия при навигации.
 * @param props - Проект, лист, коллекция и действие редактора.
 * @returns Команда добавления и состояние запроса для кнопок операций.
 */
export function useAddApiOperation({ projectId, activeSheetId, collection, onComponentAdd }: PaletteApiOperationProps) {
  const cache = useQueryClient();
  const active = useRef<AbortController | null>(null);
  const [pending, setPending] = useState<CollectionOperation | null>(null);
  const [failure, setFailure] = useState<CollectionOperation | null>(null);
  const addAvailable = Boolean(onComponentAdd);
  useLayoutEffect(() => {
    setPending(null);
    setFailure(null);
    return () => { active.current?.abort(); active.current = null; };
  }, [projectId, collection.id, activeSheetId, addAvailable]);

  /**
   * Получает настройки выбранной операции и передаёт их действию редактора.
   * @param operation - Выбранная пара HTTP-метода и шаблона пути.
   * @param position - Точка сброса на холст, если метод перетащили.
   */
  async function add(operation: CollectionOperation, position?: Node['position']) {
    if (!onComponentAdd || active.current) return;
    const request = new AbortController();
    const session = collectionSessionSignal(cache);
    const cancelOnLogout = () => request.abort();
    session.addEventListener('abort', cancelOnLogout, { once: true });
    active.current = request;
    setPending(operation);
    setFailure(null);
    try {
      const url = operationResourceUrl(projectId, collection.id, operation);
      const key = [url];
      const initialVersion = cache.getQueryState(key)?.dataUpdateCount ?? 0;
      const loaded: OperationTemplate = await apiRequest('GET', url, undefined, { signal: request.signal });
      if (request.signal.aborted) return;
      /** Настройки, подтверждённые во время загрузки, имеют приоритет над прежним ответом палитры. */
      const current = cache.getQueryState<OperationTemplate>(key);
      const newer = current?.status === 'success' && !current.isInvalidated && current.dataUpdateCount > initialVersion;
      const template = newer && current.data ? current.data : loaded;
      if (!newer) cache.setQueryData(key, loaded);
      const component = buildCollectionComponent(collection, template);
      const warnings = operationTemplateWarnings(template);
      if (position) onComponentAdd(component, position);
      else onComponentAdd(component);
      if (warnings.length) toast({ title: 'Проверьте настройки HTTP-запроса', description: warnings.join(' ') });
    } catch {
      if (!request.signal.aborted) setFailure(operation);
    } finally {
      session.removeEventListener('abort', cancelOnLogout);
      if (active.current === request) {
        active.current = null;
        setPending(null);
      }
    }
  }
  return { add, pending, failure };
}
