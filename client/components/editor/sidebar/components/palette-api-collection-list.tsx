/** @fileoverview Проектные коллекции с раскрываемым списком методов в панели элементов. */
import { useState } from 'react';
import { ChevronDown } from 'lucide-react';
import type { CollectionMeta } from '@shared/api-collections/types';
import { CatalogReadError, collectionUrl, useCatalogQuery } from '@/components/editor/api-collections/catalog-request';
import type { ApiCollectionsEntryProps } from './api-collections-entry';
import { PaletteApiOperations } from './palette-api-operations';

/** Метаданные коллекций текущего проекта, полученные от сервера. */
interface CollectionListResponse {
  /** Перечень коллекций, доступных в проекте. */
  items: CollectionMeta[];
}

/**
 * Загружает метаданные при открытии группы и операции только для раскрытой коллекции.
 * @param props - Контекст проекта и действие добавления компонента.
 * @returns Список коллекций или сообщение о состоянии чтения.
 */
export function PaletteApiCollectionList(props: ApiCollectionsEntryProps) {
  const [selectedId, select] = useState<string | null>(null);
  const query = useCatalogQuery<CollectionListResponse>(collectionUrl(props.projectId));
  if (query.isError) return <CatalogReadError error={query.error} retry={() => void query.refetch()} />;
  if (!query.data) return <p role="status" className="text-xs text-muted-foreground">Загружаем коллекции…</p>;
  if (!query.data.items.length) return <p className="pb-1 text-xs text-muted-foreground">Коллекций пока нет</p>;

  /** Встроенные схемы идут первыми, а старые записи без признака остаются в коллекциях проекта. */
  const groups = [
    { title: 'Встроенные', items: query.data.items.filter(item => item.builtin) },
    { title: 'Мои коллекции', items: query.data.items.filter(item => !item.builtin) },
  ];

  return <div className="space-y-3">
    {groups.filter(group => group.items.length > 0).map(({ title, items }) => <section key={title} aria-label={title}>
      <h4 className="mb-1 px-2 text-xs font-medium text-muted-foreground">{title}</h4>
      <ul className="space-y-1">
        {items.map(collection => <li key={collection.id} className="min-w-0 space-y-1">
          <button type="button" aria-expanded={selectedId === collection.id}
            onClick={() => select(selectedId === collection.id ? null : collection.id)}
            className="flex w-full min-w-0 items-center gap-2 rounded-lg border px-2 py-1.5 text-left hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring">
            <span className="min-w-0 flex-1">
              <span className="block break-words text-xs font-semibold">{collection.title}</span>
              <span className="block break-words text-xs text-muted-foreground">Версия {collection.apiVersion} · Методов: {collection.operationCount}</span>
            </span>
            <ChevronDown aria-hidden="true" className={`size-3.5 shrink-0 text-muted-foreground ${selectedId === collection.id ? '' : '-rotate-90'}`} />
          </button>
          {selectedId === collection.id && <PaletteApiOperations {...props} collection={collection} />}
        </li>)}
      </ul>
    </section>)}
  </div>;
}
