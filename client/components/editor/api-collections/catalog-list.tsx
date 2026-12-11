/** @fileoverview Список сохранённых API-коллекций и приглашение к первому импорту. */
import { ChevronRight, Upload } from 'lucide-react';
import type { CollectionMeta } from '@shared/api-collections/types';
import { Button } from '@/components/ui/button';
import { CatalogReadError, collectionUrl, useCatalogQuery } from './catalog-request';

/** Свойства списка сохранённых коллекций. */
interface CollectionListProps {
  /** Проект, которому принадлежат коллекции. */
  projectId: number;
  /** Открывает выбранную коллекцию. */
  onSelect: (id: string) => void;
  /** Открывает локальный предпросмотр нового файла. */
  onImport: () => void;
}

/**
 * Загружает метаданные коллекций, подробности запрашиваются после выбора.
 * @param props - Проект и навигация каталога.
 * @returns Список коллекций или соответствующее состояние загрузки.
 */
export function CollectionList({ projectId, onSelect, onImport }: CollectionListProps) {
  const query = useCatalogQuery<{ /** Коллекции текущего проекта. */ items: CollectionMeta[] }>(collectionUrl(projectId));
  if (query.isError) return <CatalogReadError error={query.error} retry={() => void query.refetch()} />;
  if (!query.data) return <p role="status" className="text-sm text-muted-foreground">Загружаем коллекции…</p>;
  const { items } = query.data;
  const upload = <Button type="button" variant="outline" onClick={onImport}><Upload />Загрузить OpenAPI</Button>;
  if (!items.length) return (
    <section className="space-y-3 py-4">
      <h3 className="font-semibold">Коллекций пока нет</h3>
      <p className="text-sm text-muted-foreground">Выберите файл OpenAPI JSON, чтобы просмотреть методы и добавить коллекцию в проект.</p>
      {upload}
    </section>
  );
  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h3 className="font-semibold">Коллекции проекта</h3>
        {upload}
      </div>
      <ul className="divide-y rounded-lg border">
        {items.map(item => (
          <li key={item.id}>
            <button type="button" onClick={() => onSelect(item.id)}
              className="flex w-full items-center gap-3 rounded-md p-3 text-left hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring">
              <span className="min-w-0 flex-1">
                <span className="block break-words font-medium">{item.title}</span>
                <span className="mt-1 block break-words text-xs text-muted-foreground">
                  Версия {item.apiVersion} · OpenAPI {item.openapiVersion} · Операций: {item.operationCount}
                </span>
              </span>
              <ChevronRight className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
