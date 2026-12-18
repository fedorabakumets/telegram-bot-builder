/** @fileoverview Поиск методов внутри коллекции и добавление выбранной операции на холст. */
import { useEffect, useRef, useState } from 'react';
import { Loader2, Plus, Search } from 'lucide-react';
import type { CollectionDetail, CollectionOperation } from '@shared/api-collections/types';
import { CatalogReadError, collectionUrl, useCatalogQuery } from '@/components/editor/api-collections/catalog-request';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useAddApiOperation, type PaletteApiOperationProps } from './use-add-api-operation';
import { startCollectionOperationDrag } from '@/components/editor/api-collections/operation-drag';
import { PaletteApiOperationGroup } from './palette-api-operation-group';
import { apiCollectionTagLabel } from './api-collection-tag-label';

/** Число методов, отрисовываемых за один шаг на узкой панели. */
const PAGE_SIZE = 30;

/**
 * Сопоставляет операции по ключу OpenAPI даже после обновления кэша.
 * @param first - Текущая операция строки.
 * @param second - Операция незавершённого или неудавшегося запроса.
 * @returns Признак совпадения пути и метода.
 */
function sameOperation(first: CollectionOperation, second: CollectionOperation | null) {
  return second !== null && first.method === second.method && first.path === second.path;
}

/**
 * Показывает методы выбранной коллекции с поиском и доступной кнопкой добавления.
 * @param props - Контекст проекта, коллекции и листа.
 * @returns Операции, сообщение о пустом поиске или состоянии загрузки.
 */
export function PaletteApiOperations(props: PaletteApiOperationProps) {
  const { projectId, activeSheetId, collection, onComponentAdd } = props;
  const query = useCatalogQuery<CollectionDetail>(collectionUrl(projectId, collection.id));
  const [search, setSearch] = useState('');
  const [limit, setLimit] = useState(PAGE_SIZE);
  const { add, pending, failure } = useAddApiOperation(props);
  const cancelDrag = useRef<() => void>();
  useEffect(() => () => cancelDrag.current?.(), [projectId, activeSheetId, collection.id]);
  if (query.isError) return <CatalogReadError error={query.error} retry={() => void query.refetch()} />;
  if (!query.data) return <p role="status" className="text-xs text-muted-foreground">Загружаем методы…</p>;
  if (!query.data.operations.length) return <p className="text-xs text-muted-foreground">В коллекции пока нет методов</p>;
  const needle = search.trim().toLowerCase();
  /** Поиск учитывает оригинальные теги и подписи, которые видит пользователь. */
  const matches = query.data.operations.filter(operation => {
    const tags = operation.tags ?? [];
    return [operation.method, operation.path, operation.operationId, operation.summary, ...tags,
      ...tags.map(tag => apiCollectionTagLabel(collection.title, tag))].join(' ').toLowerCase().includes(needle);
  });
  const categorized = query.data.operations.some(operation => operation.tags?.length);
  const groups = new Map<string, CollectionOperation[]>();
  if (categorized) for (const operation of matches) for (const tag of operation.tags?.length ? operation.tags : ['']) {
    const list = groups.get(tag) ?? [];
    list.push(operation);
    groups.set(tag, list);
  }

  /** Рисует одинаковую карточку с добавлением мышью и кнопкой. */
  function renderOperation(operation: CollectionOperation) {
        const address = `${operation.method} ${operation.path}`;
        const title = operation.summary || operation.operationId || address;
        const adding = sameOperation(operation, pending);
        const failed = sameOperation(operation, failure);
        const label = `Добавить ${operation.operationId || title} на холст (${address})`;
        return <li key={address} draggable={Boolean(onComponentAdd && !pending)}
          className="rounded-lg border border-border/60 px-2 py-1.5 [&[draggable=true]]:cursor-grab"
          onDragStart={event => {
            if (!onComponentAdd || pending) { event.preventDefault(); return; }
            cancelDrag.current?.();
            cancelDrag.current = startCollectionOperationDrag(event.dataTransfer, {
              projectId, sheetId: activeSheetId, place: position => { void add(operation, position); },
            });
          }}
          onDragEnd={() => cancelDrag.current?.()}>
          <div className="flex items-center gap-1">
            <div className="min-w-0 flex-1 text-xs">
              <p className="break-words font-medium">{title}</p>
              {operation.operationId && operation.operationId !== title &&
                <p className="break-all text-muted-foreground">{operation.operationId}</p>}
              {title !== address && <p className="break-all font-mono text-muted-foreground">{address}</p>}
            </div>
            <button type="button" onClick={() => void add(operation)} aria-label={label} title={label}
              disabled={!onComponentAdd || Boolean(pending)} aria-busy={adding}
              className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-muted hover:bg-accent disabled:opacity-50 focus-visible:ring-2 focus-visible:ring-ring">
              {adding ? <Loader2 aria-hidden="true" className="size-4 animate-spin" /> : <Plus aria-hidden="true" className="size-4" />}
            </button>
          </div>
          {failed && <p role="alert" className="mt-1 text-xs text-destructive">Не удалось добавить метод. Нажмите «+», чтобы повторить.</p>}
        </li>;
  }
  return <div className="min-w-0 space-y-1.5 pl-1">
    <div className="relative">
      <Search aria-hidden="true" className="pointer-events-none absolute left-2 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
      <Input type="search" aria-label="Найти метод" placeholder="Найти метод" value={search}
        onChange={event => { setSearch(event.target.value); setLimit(PAGE_SIZE); }} className="h-8 pl-7 text-xs" />
    </div>
    {!onComponentAdd && <p className="text-xs text-muted-foreground">Добавление HTTP-нод недоступно.</p>}
    {!matches.length && <p role="status" className="text-xs text-muted-foreground">Методы не найдены</p>}
    {categorized ? [...groups].map(([tag, operations], index) =>
      <PaletteApiOperationGroup key={JSON.stringify([tag, Boolean(needle)])} name={apiCollectionTagLabel(collection.title, tag)}
        operations={operations} initiallyOpen={Boolean(needle) || index === 0} renderOperation={renderOperation} />) : <>
      <ul className="space-y-1">{matches.slice(0, limit).map(renderOperation)}</ul>
      {matches.length > limit && <Button type="button" size="sm" variant="ghost" className="w-full text-xs"
        onClick={() => setLimit(limit + PAGE_SIZE)}>Показать ещё</Button>}
    </>}
  </div>;
}
