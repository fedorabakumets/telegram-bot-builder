/** @fileoverview Поиск по встроенным и импортированным API-коллекциям. */
import { useState } from 'react';
import { ChevronRight, Upload } from 'lucide-react';
import type { CollectionMeta } from '@shared/api-collections/types';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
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
  const [search, setSearch] = useState('');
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
  const term = search.trim().toLowerCase();
  const matches = items.filter(item => item.title.toLowerCase().includes(term));
  const groups = [
    { title: 'Встроенные', items: matches.filter(item => item.builtin) },
    { title: 'Мои коллекции', items: matches.filter(item => !item.builtin) },
  ];
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Input type="search" aria-label="Поиск коллекций" placeholder="Поиск по названию"
          className="min-w-0 flex-1 basis-52" value={search} onChange={event => setSearch(event.target.value)} />
        {upload}
      </div>
      {!matches.length && <p role="status" className="text-sm text-muted-foreground">Коллекции не найдены</p>}
      {groups.map(group => group.items.length > 0 && (
        <section key={group.title} aria-label={group.title} className="space-y-2">
          <h3 className="font-semibold">{group.title}</h3>
          <CollectionRows items={group.items} onSelect={onSelect} />
        </section>
      ))}
    </div>
  );
}

/**
 * Отображает результаты одного раздела с выбором по идентификатору.
 * @param props - Метаданные коллекций и обработчик выбора.
 * @returns Список кнопок для открытия коллекций.
 */
function CollectionRows({ items, onSelect }: Pick<CollectionListProps, 'onSelect'> & {
  /** Коллекции, прошедшие фильтр поиска. */
  items: CollectionMeta[];
}) {
  return (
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
  );
}
