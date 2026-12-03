/** @fileoverview Экран настройки полей выбранного метода в управлении API-коллекцией. */
import { useLayoutEffect, useRef } from 'react';
import { useQuery } from '@tanstack/react-query';
import { ArrowLeft } from 'lucide-react';
import type { CollectionMeta, CollectionOperation, OperationTemplate } from '@shared/api-collections/types';
import { Button } from '@/components/ui/button';
import { apiRequest } from '@/queryClient';
import { CatalogReadError } from './catalog-request';
import { operationResourceUrl } from './use-operation-guide';
import { VisibleFieldsForm } from './visible-fields-form';

/** Контекст операции в текущей коллекции. */
interface VisibleFieldsPanelProps {
  /** Проект, в котором открыт каталог. */
  projectId: number;
  /** Сохранённая коллекция. */
  collection: CollectionMeta;
  /** Операция из результатов поиска. */
  operation: CollectionOperation;
  /** Возврат к прежним результатам и кнопке операции. */
  onBack: () => void;
}

/**
 * Читает актуальное описание операции и открывает единственную форму её настройки.
 * @param props - Проект, выбранный метод и навигация.
 * @returns Экран операции.
 */
export function VisibleFieldsPanel({ projectId, collection, operation, onBack }: VisibleFieldsPanelProps) {
  const heading = useRef<HTMLHeadingElement>(null);
  useLayoutEffect(() => { heading.current?.focus(); }, []);
  const url = operationResourceUrl(projectId, collection.id, operation);
  const query = useQuery<OperationTemplate>({
    queryKey: [url], queryFn: ({ signal }) => apiRequest('GET', url, undefined, { signal }), staleTime: 0, retry: false,
  });
  return <section className="min-w-0 space-y-4">
    <Button type="button" size="sm" variant="ghost" onClick={onBack}><ArrowLeft /> К операциям</Button>
    <header className="space-y-1">
      <h3 ref={heading} tabIndex={-1} className="text-base font-semibold">Поля операции</h3>
      <p className="break-words text-sm text-muted-foreground">{collection.title} · <code>{operation.method} {operation.path}</code></p>
    </header>
    {query.isError ? <CatalogReadError operation error={query.error} retry={() => void query.refetch()} /> :
      query.data ? <VisibleFieldsForm key={url} projectId={projectId} collection={collection} operation={query.data} /> :
        <p role="status" className="text-sm text-muted-foreground">Загружаем поля операции…</p>}
  </section>;
}
